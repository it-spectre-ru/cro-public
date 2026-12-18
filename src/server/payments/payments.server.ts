import { resolveLocale } from "../../i18n/locale.ts";
import { metricsEnabled, record, traceId } from "../metrics.server.ts";
import { checkout } from "./checkout.server.ts";
import { env } from "../../lib/env.server.ts";
import type { AuditStatus } from "@/lib/predict-types";
import {
  confirmWebhookMetrics,
  getAudit,
  hasPstOrder,
  markAuditPaid,
  pstOrderBatches,
  getStatusAudit,
  getAuditHeader,
  type StatusAudit,
} from "../reports/audits.server.ts";
import { fetchPstOrder, pstConfig } from "./pst-client.server.ts";
import { isAuditId, parsePstPublicOrderNotice, verifyPstSignatures } from "./payment-signature.ts";
import { toProReport } from "../reports/pro-report.ts";
import {
  downloadAuditReport,
  freeReportDownloads,
  paymentsEnabled,
  reportDownloadUrl,
} from "../reports/report-access.server.ts";

export function publicAudit(audit: StatusAudit): AuditStatus {
  return {
    audit_id: audit.id,
    ...(metricsEnabled() && { trace_id: traceId(audit.id) }),
    target_url: audit.targetUrl,
    is_paid: audit.isPaid,
    free_report: audit.publicReport,
    pro_report: audit.isPaid ? toProReport(audit.publicReport, audit.gated) : null,
    download_url: audit.isPaid || freeReportDownloads() ? reportDownloadUrl(audit.id) : null,
  };
}

export async function handleCreateCheckout(request: Request): Promise<Response> {
  if (!paymentsEnabled()) {
    return Response.json(
      { error: { code: "PAYMENTS_DISABLED" } },
      { status: 409, headers: { "cache-control": "no-store" } },
    );
  }
  let body: {
    audit_id?: unknown;
    target_url?: unknown;
    customer_email?: unknown;
    lang?: unknown;
    provider?: unknown;
  } | null;
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: { code: "BAD_REQUEST" } }, { status: 400 });
  }
  const auditId = typeof body?.audit_id === "string" ? body.audit_id : "";
  if (!body || !isAuditId(auditId)) {
    return Response.json({ error: { code: "BAD_REQUEST" } }, { status: 400 });
  }
  const audit = await getAuditHeader(auditId);
  if (!audit) {
    return Response.json({ error: { code: "REPORT_NOT_FOUND" } }, { status: 404 });
  }
  if (
    typeof body.target_url === "string" &&
    body.target_url.trim() &&
    body.target_url.trim() !== audit.targetUrl
  ) {
    return Response.json({ error: { code: "BAD_REQUEST" } }, { status: 400 });
  }
  const email = typeof body.customer_email === "string" ? body.customer_email.trim() : "";
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.json({ error: { code: "BAD_REQUEST" } }, { status: 400 });
  }
  if (audit.isPaid) {
    return Response.json({ status: "paid" }, { headers: { "cache-control": "no-store" } });
  }

  if (body.provider !== undefined && body.provider !== "pst") {
    return Response.json({ error: { code: "PAYMENT_PROVIDER_UNSUPPORTED" } }, { status: 501 });
  }

  const config = pstConfig();
  if (!config) {
    return Response.json(
      {
        error: {
          code: "PAYMENT_NOT_CONFIGURED",
        },
      },
      { status: 503 },
    );
  }

  try {
    const result = await checkout(config, audit, email, resolveLocale(body.lang ?? audit.locale));
    if (!result)
      return Response.json(
        { error: { code: "CHECKOUT_IN_PROGRESS" } },
        { status: 409, headers: { "retry-after": "2" } },
      );
    return Response.json(result, { headers: { "cache-control": "private, no-store" } });
  } catch {
    return Response.json({ error: { code: "PAYMENT_UPSTREAM" } }, { status: 502 });
  }
}

async function checkPstOrder(
  auditId: string,
  orderId: string,
  config: NonNullable<ReturnType<typeof pstConfig>>,
) {
  const order = await fetchPstOrder(config, orderId);
  if (!order) return null;
  if (order.merchant_uuid !== config.merchantUuid) return null;
  const status = typeof order.status === "string" ? order.status.toLowerCase() : null;
  const parsed = parsePstPublicOrderNotice(order, orderId);
  if (
    !("notice" in parsed) ||
    parsed.notice.auditId !== auditId ||
    parsed.notice.paymentId !== orderId
  ) {
    return { status, confirmed: false };
  }
  await markAuditPaid(parsed.notice);
  return { status, confirmed: true };
}

async function recordWebhook(auditId: string, orderId: string | null) {
  if (!metricsEnabled()) return;
  try {
    const paid_ms = await confirmWebhookMetrics(auditId, orderId);
    if (paid_ms === null) return;
    const fields = { trace_id: traceId(auditId), paid_ms };
    record("payment_succeeded", fields);
    record("report_unlocked", fields);
  } catch {
    // Telemetry must not change the provider acknowledgement.
    console.error("[metrics] webhook reconciliation failed");
  }
}

export async function handlePaymentWebhook(request: Request): Promise<Response> {
  const raw = await request.text();
  if (raw.length > 1_000_000) {
    return Response.json({ error: { code: "BAD_REQUEST" } }, { status: 413 });
  }
  let data: Record<string, unknown> | undefined;
  try {
    data = JSON.parse(raw)?.data;
  } catch {
    return Response.json({ error: { code: "BAD_REQUEST" } }, { status: 400 });
  }
  const config = pstConfig();
  if (!config) {
    return Response.json({ error: { code: "PAYMENT_NOT_CONFIGURED" } }, { status: 503 });
  }
  const rotationSecrets = (env("PST_WEBHOOK_SECRET") ?? "")
    .split(",")
    .map((key) => key.trim())
    .filter(Boolean);
  if (!verifyPstSignatures(raw, [config.secret, ...rotationSecrets], env("PST_KEY_ID"))) {
    return Response.json({ error: { code: "BAD_SIGNATURE" } }, { status: 401 });
  }

  if (data?.merchant_uuid !== config.merchantUuid) {
    return Response.json({ error: { code: "PAYMENT_MERCHANT_MISMATCH" } }, { status: 400 });
  }
  const parsed = parsePstPublicOrderNotice(data);
  if ("ignore" in parsed) return Response.json({ received: true, applied: false });
  if ("error" in parsed) {
    return Response.json({ error: { code: "BAD_REQUEST" } }, { status: 400 });
  }

  if (typeof data.uuid === "string") {
    if (!(await hasPstOrder(parsed.notice.auditId, parsed.notice.paymentId))) {
      return Response.json({ error: { code: "PAYMENT_ORDER_MISMATCH" } }, { status: 404 });
    }
    const applied = await markAuditPaid(parsed.notice);
    await recordWebhook(parsed.notice.auditId, parsed.notice.paymentId);
    return Response.json({ received: true, applied });
  }

  // Some signed notifications omit the order UUID. Confirm against a locally stored PST order.
  const audit = await getAuditHeader(parsed.notice.auditId);
  if (audit?.isPaid) {
    await recordWebhook(parsed.notice.auditId, null);
    return Response.json({ received: true, applied: false });
  }
  let found = false;
  for await (const orders of pstOrderBatches(parsed.notice.auditId)) {
    found = true;
    const results = await Promise.allSettled(
      orders.map((orderId) => checkPstOrder(parsed.notice.auditId, orderId, config)),
    );
    if (results.some((result) => result.status === "fulfilled" && result.value?.confirmed)) {
      await recordWebhook(parsed.notice.auditId, null);
      return Response.json({ received: true, applied: true });
    }
  }
  if (!found) return Response.json({ error: { code: "PAYMENT_ORDER_MISMATCH" } }, { status: 404 });
  return Response.json({ error: { code: "PAYMENT_CONFIRMATION_PENDING" } }, { status: 503 });
}

// Only UI polling is throttled. Webhooks always reconcile directly with PST.
const polls = new Map<string, { until: number; result: ReturnType<typeof checkPstOrder> }>();
function pollOrder(...args: Parameters<typeof checkPstOrder>) {
  const key = args[1];
  const now = Date.now();
  for (const [id, poll] of polls) {
    if (poll.until > now) break;
    polls.delete(id);
  }
  const existing = polls.get(key);
  if (existing) return existing.result;
  if (polls.size >= 2048) polls.delete(polls.keys().next().value!);
  const result = checkPstOrder(...args);
  polls.set(key, { until: now + 8000, result });
  return result;
}

export async function handleAuditStatus(
  auditId: string,
  query: URLSearchParams,
): Promise<Response> {
  const headers = { "cache-control": "private, no-store" };
  if (!isAuditId(auditId)) {
    return Response.json({ error: { code: "BAD_REQUEST" } }, { status: 400, headers });
  }
  if (query.get("download") === "1") {
    const audit = await getAudit(auditId);
    if (!audit)
      return Response.json({ error: { code: "REPORT_NOT_FOUND" } }, { status: 404, headers });
    return downloadAuditReport(audit, query.get("lang"), query.get("format") === "html");
  }

  const orderId = query.get("order_id");
  const config = paymentsEnabled() ? pstConfig() : null;
  let pstStatus: string | null = null;
  if (config && orderId && isAuditId(orderId) && (await hasPstOrder(auditId, orderId, true))) {
    try {
      const result = await pollOrder(auditId, orderId, config);
      pstStatus = result?.status ?? null;
    } catch (error) {
      console.error("[payment] pst status sync failed", error);
    }
  }

  const audit = await getStatusAudit(auditId);
  if (!audit)
    return Response.json({ error: { code: "REPORT_NOT_FOUND" } }, { status: 404, headers });
  return Response.json(
    { ...publicAudit(audit), ...(pstStatus ? { order_status: pstStatus } : {}) },
    { headers },
  );
}
