import { env } from "@/lib/env.server";
import type { AuditStatus } from "@/lib/predict-types";
import { getAudit, hasPstOrder, markAuditPaid, recentPstOrders, savePstOrder, type StoredAudit } from "../reports/audits.server.ts";
import { createPstOrder, fetchPstOrder, paymentDetails, pstConfig } from "./pst-client.server.ts";
import {
  hasPstSignatures,
  isAuditId,
  parsePstPublicOrderNotice,
  verifyGenericSignature,
  verifyPstSignatures,
  verifyStripeSignature,
} from "./payment-signature.ts";
import { toProReport } from "../reports/pro-report.ts";
import { downloadAuditReport, freeReportDownloads, paymentsEnabled, reportDownloadUrl } from "../reports/report-access.server.ts";

export { hasPstSignatures, verifyGenericSignature, verifyPstSignatures, verifyStripeSignature };

export function publicAudit(audit: StoredAudit): AuditStatus {
  return {
    audit_id: audit.id,
    target_url: audit.targetUrl,
    is_paid: audit.isPaid,
    free_report: audit.publicReport,
    pro_report: audit.isPaid ? toProReport(audit.publicReport, audit.gated) : null,
    download_url: audit.isPaid || freeReportDownloads() ? reportDownloadUrl(audit.id) : null,
  };
}

/**
 * Stripe checkout stub.
 * Stripe is intentionally disabled as a stub while PST.NET is the active gateway.
 */
export function createStripeCheckoutStub(): Response {
  return Response.json(
    {
      error: {
        code: "PAYMENT_PROVIDER_STUB",
        message: "Stripe оставлен как заглушка. Для оплаты используется платёжный шлюз PST.NET.",
      },
    },
    { status: 501 },
  );
}

export async function handleCreateCheckout(request: Request): Promise<Response> {
  if (!paymentsEnabled()) {
    return Response.json(
      { error: { code: "PAYMENTS_DISABLED" } },
      { status: 409, headers: { "cache-control": "no-store" } },
    );
  }
  let body: { audit_id?: unknown; target_url?: unknown; customer_email?: unknown; provider?: unknown } | null;
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: { code: "BAD_REQUEST", message: "Нужен JSON с audit_id." } }, { status: 400 });
  }
  const auditId = typeof body?.audit_id === "string" ? body.audit_id : "";
  if (!body || !isAuditId(auditId)) {
    return Response.json({ error: { code: "BAD_REQUEST", message: "Некорректный audit_id." } }, { status: 400 });
  }
  const audit = await getAudit(auditId);
  if (!audit) {
    return Response.json(
      { error: { code: "REPORT_NOT_FOUND", message: "Отчёт не найден или устарел. Запустите проверку ещё раз." } },
      { status: 404 },
    );
  }
  if (typeof body.target_url === "string" && body.target_url.trim() && body.target_url.trim() !== audit.targetUrl) {
    return Response.json({ error: { code: "BAD_REQUEST", message: "Адрес страницы не совпадает с отчётом." } }, { status: 400 });
  }
  const email = typeof body.customer_email === "string" ? body.customer_email.trim() : "";
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.json({ error: { code: "BAD_REQUEST", message: "Почта указана неверно." } }, { status: 400 });
  }
  if (audit.isPaid) {
    return Response.json({ status: "paid" }, { headers: { "cache-control": "no-store" } });
  }

  if (body.provider === "stripe") {
    return createStripeCheckoutStub();
  }

  const config = pstConfig();
  if (!config) {
    return Response.json(
      {
        error: {
          code: "PAYMENT_NOT_CONFIGURED",
          message: "Оплата сейчас недоступна. Попробуйте позже.",
        },
      },
      { status: 503 },
    );
  }

  let order;
  try {
    order = await createPstOrder(config, audit, email);
  } catch (error) {
    console.error("[payment] pst order request failed", error);
    return Response.json(
      { error: { code: "PAYMENT_UPSTREAM", message: "Не удалось связаться с PST.NET. Попробуйте ещё раз." } },
      { status: 502 },
    );
  }

  const orderUuid = order.id;
  if (!orderUuid || !(await savePstOrder(auditId, orderUuid))) {
    console.error("[payment] pst create order failed", order.httpStatus);
    return Response.json(
      { error: { code: "PAYMENT_UPSTREAM", message: "Не удалось создать счёт в PST.NET." } },
      { status: 502 },
    );
  }

  return Response.json({
    provider: "pst",
    payment_id: orderUuid,
    order_uuid: orderUuid,
    audit_id: audit.id,
    status: order.status,
    ...await paymentDetails(config, orderUuid),
  }, { headers: { "cache-control": "no-store" } });
}

async function checkPstOrder(auditId: string, orderId: string, config: NonNullable<ReturnType<typeof pstConfig>>) {
  const order = await fetchPstOrder(config, orderId);
  if (!order) return null;
  if (order.merchant_uuid !== config.merchantUuid) return null;
  const status = typeof order.status === "string" ? order.status.toLowerCase() : null;
  const parsed = parsePstPublicOrderNotice(order, orderId);
  if (!("notice" in parsed) || parsed.notice.auditId !== auditId || parsed.notice.paymentId !== orderId) {
    return { status, confirmed: false };
  }
  await markAuditPaid(parsed.notice);
  return { status, confirmed: true };
}

export async function handlePaymentWebhook(request: Request): Promise<Response> {
  const raw = await request.text();
  if (raw.length > 1_000_000) {
    return Response.json({ error: { code: "BAD_REQUEST" } }, { status: 413 });
  }
  const config = pstConfig();
  if (!config) {
    return Response.json({ error: { code: "PAYMENT_NOT_CONFIGURED" } }, { status: 503 });
  }
  const rotationSecrets = (env("PST_WEBHOOK_SECRET") ?? "").split(",").map((key) => key.trim());
  if (!verifyPstSignatures(raw, [config.secret, ...rotationSecrets], env("PST_KEY_ID"))) {
    return Response.json({ error: { code: "BAD_SIGNATURE" } }, { status: 401 });
  }

  const { data } = JSON.parse(raw) as { data?: Record<string, unknown> };
  if (data?.merchant_uuid !== config.merchantUuid) {
    return Response.json({ error: { code: "PAYMENT_MERCHANT_MISMATCH" } }, { status: 400 });
  }
  const parsed = parsePstPublicOrderNotice(data);
  if ("ignore" in parsed) return Response.json({ received: true, applied: false });
  if ("error" in parsed) {
    return Response.json({ error: { code: "BAD_REQUEST", message: parsed.error } }, { status: 400 });
  }

  if (typeof data.uuid === "string") {
    if (!(await hasPstOrder(parsed.notice.auditId, parsed.notice.paymentId))) {
      return Response.json({ error: { code: "PAYMENT_ORDER_MISMATCH" } }, { status: 404 });
    }
    const applied = await markAuditPaid(parsed.notice);
    return Response.json({ received: true, applied });
  }

  // Some signed notifications omit the order UUID. Confirm against a locally stored PST order.
  const audit = await getAudit(parsed.notice.auditId);
  if (audit?.isPaid) return Response.json({ received: true, applied: false });
  const orders = await recentPstOrders(parsed.notice.auditId);
  if (orders.length === 0) {
    return Response.json({ error: { code: "PAYMENT_ORDER_MISMATCH" } }, { status: 404 });
  }
  const results = await Promise.allSettled(orders.map((orderId) => checkPstOrder(parsed.notice.auditId, orderId, config)));
  if (results.some((result) => result.status === "fulfilled" && result.value?.confirmed)) {
    return Response.json({ received: true, applied: true });
  }
  return Response.json({ error: { code: "PAYMENT_CONFIRMATION_PENDING" } }, { status: 503 });
}

export async function handleAuditStatus(auditId: string, query: URLSearchParams): Promise<Response> {
  const headers = { "cache-control": "private, no-store" };
  if (!isAuditId(auditId)) {
    return Response.json({ error: { code: "BAD_REQUEST", message: "Некорректный audit_id." } }, { status: 400, headers });
  }
  let audit = await getAudit(auditId);
  if (!audit) {
    return Response.json(
      { error: { code: "REPORT_NOT_FOUND", message: "Отчёт не найден или устарел. Запустите проверку ещё раз." } },
      { status: 404, headers },
    );
  }
  if (query.get("download") === "1") {
    return downloadAuditReport(audit, query.get("lang"), query.get("format") === "html");
  }

  const orderId = query.get("order_id");
  const config = paymentsEnabled() ? pstConfig() : null;
  let pstStatus: string | null = null;
  if (!audit.isPaid && config && orderId && isAuditId(orderId) && await hasPstOrder(auditId, orderId)) {
    try {
      const result = await checkPstOrder(auditId, orderId, config);
      pstStatus = result?.status ?? null;
      if (result?.confirmed) audit = await getAudit(auditId) ?? audit;
    } catch (error) {
      console.error("[payment] pst status sync failed", error);
    }
  }

  return Response.json(
    { ...publicAudit(audit), ...(pstStatus ? { order_status: pstStatus } : {}) },
    { headers },
  );
}
