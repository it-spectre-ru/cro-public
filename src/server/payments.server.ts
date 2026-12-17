import { env } from "@/lib/env.server";
import type { AuditStatus } from "@/lib/predict-types";
import { getAudit, hasPstOrder, markAuditPaid, recentPstOrders, savePstOrder, type StoredAudit } from "./audits.server.ts";
import { PRO_AMOUNT_CENTS, PST_API_BASE_DEFAULT } from "./constants.ts";
import {
  hasPstSignatures,
  isAuditId,
  parsePstPublicOrderNotice,
  verifyGenericSignature,
  verifyPstSignatures,
  verifyStripeSignature,
} from "./payment-signature.ts";
import { toProReport } from "./pro-report.ts";
import { downloadAuditReport, freeReportDownloads, paymentsEnabled, reportDownloadUrl } from "./report-access.server.ts";

export { hasPstSignatures, verifyGenericSignature, verifyPstSignatures, verifyStripeSignature };

export type PstPaymentVariant = {
  network: string;
  token: string;
  precision?: number;
  address: string;
  amount: string;
  rate?: string;
};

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

function pstConfig() {
  const secret = env("PST_SECRET_KEY")?.replace(/^Bearer\s+/i, "").trim();
  const merchantUuid = env("PST_MERCHANT_UUID");
  const base = URL.parse(env("PST_API_BASE_URL") ?? PST_API_BASE_DEFAULT);
  if (!secret || !merchantUuid || !isAuditId(merchantUuid) || base?.protocol !== "https:") {
    return null;
  }
  if (base.username || base.password || base.search || base.hash) {
    return null;
  }
  return { secret, merchantUuid, base: base.href.replace(/\/+$/, "") };
}

function buildPstOrderPayload(audit: StoredAudit, email: string): Record<string, unknown> {
  const amount = (PRO_AMOUNT_CENTS / 100).toFixed(2); // "19.00"
  const mode = (env("PST_STORE_MODE") ?? "convert_to_usd").toLowerCase();
  const explicitNetwork = env("PST_TARGET_NETWORK");
  const explicitCurrency = env("PST_TARGET_CURRENCY");
  const explicitAllowConv = env("PST_ALLOW_CONVERSION");

  const payload: Record<string, unknown> = {
    order: {
      id: audit.id,
      product: "Pro-аудит конверсии",
      customer_id: email || audit.id,
    },
    amount,
  };

  if (mode === "keep_stablecoins" || mode === "stablecoins") {
    payload.target_currency = explicitCurrency ?? "USDT";
  } else if (mode === "no_conversion_auto" || mode === "no_conversion_fiat") {
    payload.target_network = explicitNetwork ?? "fiat";
    payload.target_currency = explicitCurrency ?? "USD";
    payload.allow_conversion = true;
  } else if (mode === "no_conversion_fixed" || mode === "no_conversion") {
    payload.target_network = explicitNetwork ?? "tron";
    payload.target_currency = explicitCurrency ?? "usdt";
    payload.allow_conversion = explicitAllowConv ? explicitAllowConv === "true" : false;
  } else {
    // Default: "convert_to_usd"
    payload.target_currency = explicitCurrency ?? "USD";
    if (explicitNetwork) payload.target_network = explicitNetwork;
    if (explicitAllowConv) payload.allow_conversion = explicitAllowConv === "true";
  }

  return payload;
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

  const { base, merchantUuid, secret } = config;
  const orderPayload = buildPstOrderPayload(audit, email);
  let createRes: Response;
  try {
    createRes = await fetch(`${base}/merchant/${encodeURIComponent(merchantUuid)}/order`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${secret}`,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify(orderPayload),
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    console.error("[payment] pst order request failed", error);
    return Response.json(
      { error: { code: "PAYMENT_UPSTREAM", message: "Не удалось связаться с PST.NET. Попробуйте ещё раз." } },
      { status: 502 },
    );
  }

  const createText = await createRes.text().catch(() => "");
  let createJson: {
    uuid?: string;
    id?: string;
    data?: { uuid?: string; id?: string; status?: string };
  } = {};
  try {
    createJson = JSON.parse(createText) as typeof createJson;
  } catch {
    /* non-JSON upstream body */
  }

  const orderUuid = createJson.data?.uuid ?? createJson.uuid ?? createJson.data?.id ?? createJson.id;
  if (!createRes.ok || typeof orderUuid !== "string" || !isAuditId(orderUuid) || !(await savePstOrder(auditId, orderUuid))) {
    console.error("[payment] pst create order failed", createRes.status);
    return Response.json(
      { error: { code: "PAYMENT_UPSTREAM", message: "Не удалось создать счёт в PST.NET." } },
      { status: 502 },
    );
  }

  // Fetch public order details and payment variants (deposit addresses + amounts per network/token)
  const [variantsRes, publicOrderRes] = await Promise.all([
    fetch(`${base}/merchant/public/${encodeURIComponent(orderUuid)}/payment-variants`, {
      headers: { accept: "application/json", authorization: `Bearer ${secret}` },
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    }).catch(() => null),
    fetch(`${base}/merchant/public/${encodeURIComponent(orderUuid)}`, {
      headers: { accept: "application/json", authorization: `Bearer ${secret}` },
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    }).catch(() => null),
  ]);

  const variantsText = variantsRes ? await variantsRes.text().catch(() => "") : "";
  const publicOrderText = publicOrderRes ? await publicOrderRes.text().catch(() => "") : "";

  let variantsRaw: unknown = {};
  try {
    variantsRaw = variantsText ? JSON.parse(variantsText) : {};
  } catch {
    variantsRaw = {};
  }

  let publicOrderRaw: Record<string, unknown> = {};
  try {
    const parsed = publicOrderText ? JSON.parse(publicOrderText) : {};
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      publicOrderRaw = parsed as Record<string, unknown>;
    }
  } catch {
    publicOrderRaw = {};
  }

  const variantsObj =
    variantsRaw && typeof variantsRaw === "object" && !Array.isArray(variantsRaw)
      ? (variantsRaw as Record<string, unknown>)
      : {};
  const variantsData = variantsObj.data;
  const variantsDataObj =
    variantsData && typeof variantsData === "object" && !Array.isArray(variantsData)
      ? (variantsData as Record<string, unknown>)
      : {};

  const rawList: unknown[] = Array.isArray(variantsRaw)
    ? variantsRaw
    : Array.isArray(variantsObj.variants)
      ? variantsObj.variants
      : Array.isArray(variantsObj.payment_variants)
        ? variantsObj.payment_variants
        : Array.isArray(variantsData)
          ? variantsData
          : Array.isArray(variantsDataObj.variants)
            ? variantsDataObj.variants
            : Array.isArray(variantsDataObj.payment_variants)
              ? variantsDataObj.payment_variants
              : [];

  const variants: PstPaymentVariant[] = rawList
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
    .map((item) => ({
      network: String(item.network ?? item.chain ?? ""),
      token: String(item.token ?? item.currency ?? item.asset ?? ""),
      precision: typeof item.precision === "number" ? item.precision : undefined,
      address: String(item.address ?? item.deposit_address ?? item.wallet ?? ""),
      amount: String(item.amount ?? ""),
      rate: item.rate != null ? String(item.rate) : undefined,
    }))
    .filter((v) => Boolean(v.address && v.network));

  if (variants.length === 0) {
    console.warn(
      "[payment] pst payment-variants empty",
      variantsRes?.status ?? "no-response",
    );
  }

  const publicData =
    publicOrderRaw.data && typeof publicOrderRaw.data === "object" && !Array.isArray(publicOrderRaw.data)
      ? (publicOrderRaw.data as Record<string, unknown>)
      : publicOrderRaw;

  const expiresAt = typeof publicData.expires_at === "string" ? publicData.expires_at : null;
  const rawAmount =
    publicData.amount ?? variantsDataObj.amount ?? variantsObj.amount ?? "19.00";
  const numericAmount = Number(rawAmount);
  const displayAmount = Number.isFinite(numericAmount) ? numericAmount.toFixed(2) : String(rawAmount);
  const displayCurrency = String(
    publicData.target_currency ?? variantsDataObj.target_currency ?? variantsObj.target_currency ?? "USD",
  ).toUpperCase();

  return Response.json({
    provider: "pst",
    payment_id: orderUuid,
    order_uuid: orderUuid,
    audit_id: audit.id,
    status: createJson.data?.status ?? "pending",
    amount: displayAmount,
    currency: displayCurrency,
    expires_at: expiresAt,
    variants,
  }, { headers: { "cache-control": "no-store" } });
}

async function checkPstOrder(auditId: string, orderId: string, config: NonNullable<ReturnType<typeof pstConfig>>) {
  const response = await fetch(`${config.base}/merchant/public/${encodeURIComponent(orderId)}`, {
    headers: { accept: "application/json", authorization: `Bearer ${config.secret}` },
    redirect: "error",
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) return null;
  const json = (await response.json()) as Record<string, unknown>;
  // Some merchant API deployments return the order directly instead of wrapping it in data.
  const order = json.data && typeof json.data === "object" ? json.data as Record<string, unknown> : json;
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
