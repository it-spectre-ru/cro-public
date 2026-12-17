import { z } from "zod";
import { getAudit } from "./audits.server.ts";
import {
  beginDelivery,
  cancelReportReminder,
  claimReportReminders,
  completeDelivery,
  type Delivery,
} from "./report-deliveries.server.ts";
import {
  matchesSecret,
  openRecipient,
  recipientHash,
  reportDeliveryConfig,
  reportLink,
  sealRecipient,
  type DeliveryConfig,
} from "./report-delivery-config.server.ts";
import { isAuditId } from "./payment-signature.ts";

const noStore = { "cache-control": "private, no-store", "referrer-policy": "no-referrer" };
const emailInput = z.object({
  auditId: z
    .string()
    .refine(isAuditId)
    .transform((id) => id.toLowerCase()),
  email: z.string().trim().max(254).pipe(z.email()),
  locale: z.enum(["ru", "en"]),
  reminder: z.boolean(),
});

function reply(status: number, body: Record<string, unknown> = {}) {
  return Response.json(body, { status, headers: noStore });
}

async function smallJson(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json") || !request.body)
    return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(text + decoder.decode()) as unknown;
      bytes += value.byteLength;
      if (bytes > 16_384) return null;
      text += decoder.decode(value, { stream: true });
    }
  } catch {
    return null;
  } finally {
    void reader.cancel().catch(() => undefined);
  }
}

async function sendMessage(
  config: DeliveryConfig,
  delivery: Delivery,
  host: string,
  reminder: boolean,
) {
  const recipient = openRecipient(config.key, delivery.recipient_ciphertext);
  const ru = delivery.locale === "ru";
  const link = reportLink(config.url, delivery.audit_id, delivery.locale);
  const cancel = new URL("api/v1/report-delivery/cancel", config.url);
  cancel.searchParams.set("id", delivery.id);
  cancel.searchParams.set("lang", delivery.locale);
  const subject = reminder
    ? ru
      ? `Вернуться к аудиту ${host}`
      : `Revisit your audit for ${host}`
    : ru
      ? `Ваш аудит Convertly для ${host}`
      : `Your Convertly audit for ${host}`;
  const introduction = reminder
    ? ru
      ? "Ваш бесплатный отчёт сохранён. Если правки ещё актуальны, откройте его по ссылке."
      : "Your free report is saved. You can reopen it whenever you’re ready to make changes."
    : ru
      ? "Открыть сохранённый отчёт Convertly"
      : "Open your saved Convertly report";
  const cancelLine =
    !reminder && delivery.wants_reminder
      ? `\n\n${ru ? "Отменить напоминание" : "Cancel the reminder"}\n${cancel.href}`
      : "";
  const message = `${introduction}\n${link}${cancelLine}`;

  if (delivery.channel === "email" && config.email) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${config.email.key}`,
        "content-type": "application/json",
        "idempotency-key": `audit/${delivery.id}/${reminder ? "reminder" : "link"}`,
      },
      body: JSON.stringify({ from: config.email.from, to: [recipient], subject, text: message }),
      signal: AbortSignal.timeout(8000),
    });
    await response.body?.cancel();
    return response.ok;
  }
  if (delivery.channel === "telegram" && config.telegram) {
    const response = await fetch(
      `https://api.telegram.org/bot${config.telegram.token}/sendMessage`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          chat_id: recipient,
          text: `${subject}\n\n${message}`,
          link_preview_options: { is_disabled: true },
        }),
        signal: AbortSignal.timeout(8000),
      },
    );
    const result = (await response.json()) as { ok?: boolean };
    return response.ok && result.ok === true;
  }
  return false;
}

async function deliver(
  config: DeliveryConfig,
  input: {
    auditId: string;
    recipient: string;
    locale: Delivery["locale"];
    channel: Delivery["channel"];
    reminder: boolean;
  },
) {
  const audit = await getAudit(input.auditId);
  if (!audit) return reply(404, { code: "REPORT_NOT_FOUND" });
  const wantsReminder = input.reminder && Boolean(config.cronSecret) && !audit.isPaid;
  const result = await beginDelivery({
    auditId: input.auditId,
    channel: input.channel,
    recipientHash: recipientHash(config.key, input.channel, input.recipient),
    ciphertext: sealRecipient(config.key, input.recipient),
    wants_reminder: wantsReminder,
    locale: input.locale,
  });
  if (result.status === "sent") return reply(200, { reminder: result.reminder });
  if (result.status === "limited") return reply(429, { code: "DELIVERY_LIMITED" });
  if (result.status !== "send") return reply(503, { code: "DELIVERY_RETRY" });
  const { delivery } = result;
  try {
    const host = new URL(audit.targetUrl).hostname;
    if (await sendMessage(config, delivery, host, false)) {
      const reminder = await completeDelivery(delivery, delivery.wants_reminder && !audit.isPaid);
      return reply(200, { reminder });
    }
  } catch {
    // Transport errors can include the Telegram token or email address.
  }
  return reply(503, { code: "DELIVERY_RETRY" });
}

export async function handleReportEmail(request: Request) {
  const config = reportDeliveryConfig();
  if (!config?.email) return reply(503, { code: "DELIVERY_UNAVAILABLE" });
  const parsed = emailInput.safeParse(await smallJson(request));
  if (!parsed.success) return reply(400, { code: "BAD_REQUEST" });
  const { email, ...input } = parsed.data;
  return deliver(config, { ...input, recipient: email, channel: "email" });
}

export async function handleTelegramUpdate(request: Request) {
  const config = reportDeliveryConfig();
  if (
    !config?.telegram ||
    !matchesSecret(
      request.headers.get("x-telegram-bot-api-secret-token"),
      config.telegram.webhookSecret,
    )
  )
    return reply(401);
  const update = (await smallJson(request)) as {
    message?: { text?: string; chat?: { id?: number; type?: string } };
  } | null;
  const message = update?.message;
  if (
    message?.chat?.type !== "private" ||
    !Number.isSafeInteger(message.chat.id) ||
    typeof message.text !== "string"
  )
    return reply(200);
  const command = /^\/start(?:@\w+)? (ru|en)_([01])_([\da-f-]+)$/i.exec(message.text);
  if (!command || !isAuditId(command[3])) return reply(200);
  const result = await deliver(config, {
    auditId: command[3].toLowerCase(),
    recipient: String(message.chat.id),
    locale: command[1].toLowerCase() === "en" ? "en" : "ru",
    channel: "telegram",
    reminder: command[2] === "1",
  });
  await result.body?.cancel();
  return reply(200);
}

export async function handleReportReminders(request: Request) {
  const config = reportDeliveryConfig();
  if (
    !config?.cronSecret ||
    !matchesSecret(request.headers.get("authorization"), `Bearer ${config.cronSecret}`)
  ) {
    return reply(401);
  }
  const deliveries = await claimReportReminders();
  const results = await Promise.allSettled(
    deliveries.map(async (delivery) => {
      const audit = await getAudit(delivery.audit_id);
      if (!audit || audit.isPaid) return false;
      return sendMessage(config, delivery, new URL(audit.targetUrl).hostname, true);
    }),
  );
  const sent = results.filter((result) => result.status === "fulfilled" && result.value).length;
  return reply(200, { processed: deliveries.length, sent });
}

export async function handleReminderCancellation(request: Request) {
  const params = new URL(request.url).searchParams;
  const id = params.get("id");
  if (!id || !isAuditId(id)) return reply(400);
  const ru = params.get("lang") !== "en";
  const done = request.method === "POST";
  if (done) await cancelReportReminder(id);
  const title = done
    ? ru
      ? "Напоминание отменено"
      : "Reminder cancelled"
    : ru
      ? "Отменить напоминание Convertly"
      : "Cancel the Convertly reminder";
  const button = ru ? "Отменить напоминание" : "Cancel reminder";
  return new Response(
    `<!doctype html><html lang="${ru ? "ru" : "en"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head><body><main><h1>${title}</h1>${done ? "" : `<form method="post"><button>${button}</button></form>`}</main></body></html>`,
    {
      headers: {
        ...noStore,
        "content-type": "text/html; charset=utf-8",
        "content-security-policy": "default-src 'none'; form-action 'self'; frame-ancestors 'none'",
        "x-content-type-options": "nosniff",
      },
    },
  );
}
