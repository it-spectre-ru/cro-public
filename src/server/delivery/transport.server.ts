import type { Delivery } from "./report-deliveries.server.ts";
import { openRecipient, reportLink, type DeliveryConfig } from "./report-delivery-config.server.ts";

export async function sendMessage(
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
