import { resolveLocale } from "../i18n/locale.ts";
import { env } from "@/lib/env.server";
import type { AuditStatus } from "@/lib/predict-types";
import { getAudit, markAuditPaid, type StoredAudit } from "./audits.server.ts";
import { PRO_AMOUNT_CENTS, PST_API_BASE_DEFAULT } from "./constants.ts";
import {
  hasPstSignatures,
  isAuditId,
  parsePstPublicOrderNotice,
  readPaidNotice,
  verifyGenericSignature,
  verifyPstSignatures,
  verifyStripeSignature,
} from "./payment-signature.ts";
import { toProReport } from "./pro-report.ts";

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
  };
}

function originOf(request: Request): string {
  const url = new URL(request.url);
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || url.protocol.replace(":", "");
  const host = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || request.headers.get("host") || url.host;
  return `${proto}://${host}`;
}

function pstApiBase(): string {
  return (env("PST_API_BASE_URL") ?? PST_API_BASE_DEFAULT).replace(/\/+$/, "");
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
  let body: { audit_id?: unknown; target_url?: unknown; customer_email?: unknown; provider?: unknown; lang?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: { code: "BAD_REQUEST", message: "Нужен JSON с audit_id." } }, { status: 400 });
  }
  const auditId = typeof body.audit_id === "string" ? body.audit_id : "";
  if (!isAuditId(auditId)) {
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
    const back = `${originOf(request)}${import.meta.env.BASE_URL}?payment=success&audit_id=${encodeURIComponent(audit.id)}&lang=${resolveLocale(body.lang)}`;
    return Response.json({ payment_id: audit.paymentId ?? `pay_${audit.id}`, checkout_url: back, status: "paid" });
  }

  if (body.provider === "stripe") {
    return createStripeCheckoutStub();
  }

  const pstSecret = env("PST_SECRET_KEY")?.replace(/^Bearer\s+/i, "").trim();
  const merchantUuid = env("PST_MERCHANT_UUID")?.trim();
  if (!pstSecret || !merchantUuid) {
    return Response.json(
      {
        error: {
          code: "PAYMENT_NOT_CONFIGURED",
          message:
            "Платёжный шлюз PST.NET ещё не настроен (нужны PST_SECRET_KEY и PST_MERCHANT_UUID в Netlify). Деньги не списываем, отчёт остаётся закрытым.",
        },
      },
      { status: 503 },
    );
  }

  const base = pstApiBase();
  const orderPayload = buildPstOrderPayload(audit, email);
  const candidatePrefixes = env("PST_API_BASE_URL")
    ? [`${base}`, `${base}/api`]
    : [`${base}`, "https://app.pst.net/api", `${base}/api/v1`];

  let createRes: Response | null = null;
  let activePrefix = candidatePrefixes[0]!;
  let lastError: unknown = null;

  for (const prefix of candidatePrefixes) {
    try {
      const res = await fetch(`${prefix}/merchant/${encodeURIComponent(merchantUuid)}/order`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${pstSecret}`,
          "content-type": "application/json",
          accept: "application/json",
        },
        body: JSON.stringify(orderPayload),
        signal: AbortSignal.timeout(15_000),
      });
      createRes = res;
      activePrefix = prefix;
      if (res.status !== 404) break;
      console.warn("[payment] pst 404 on prefix, trying next:", prefix);
    } catch (error) {
      lastError = error;
      console.error("[payment] pst order request failed on", prefix, error);
    }
  }

  if (!createRes) {
    console.error("[payment] pst order request failed on all prefixes", lastError);
    return Response.json(
      { error: { code: "PAYMENT_UPSTREAM", message: "Не удалось связаться с PST.NET. Попробуйте ещё раз." } },
      { status: 502 },
    );
  }

  const createText = await createRes.text().catch(() => "");
  let createJson: {
    success?: boolean;
    message?: string;
    error?: string;
    uuid?: string;
    id?: string;
    data?: { uuid?: string; id?: string; status?: string };
    errors?: Record<string, unknown>;
  } = {};
  try {
    createJson = JSON.parse(createText) as typeof createJson;
  } catch {
    /* non-JSON upstream body */
  }

  const orderUuid = createJson.data?.uuid ?? createJson.uuid ?? createJson.data?.id ?? createJson.id;
  if (!createRes.ok || !orderUuid) {
    console.error("[payment] pst create order failed", createRes.status, createText.slice(0, 400));
    const detail =
      createJson.message ??
      createJson.error ??
      (createJson.errors ? JSON.stringify(createJson.errors) : "") ??
      createText.slice(0, 160);
    const shortDetail = String(detail || createText.slice(0, 160)).trim().slice(0, 200);
    const hint =
      createRes.status === 401 || createRes.status === 403
        ? `PST.NET отклонил ключ или UUID мерчанта (HTTP ${createRes.status}${shortDetail ? `: ${shortDetail}` : ""}). Проверьте PST_SECRET_KEY и PST_MERCHANT_UUID.`
        : createRes.status === 404
          ? `Мерчант или эндпоинт не найден в PST.NET (HTTP 404). Проверьте PST_MERCHANT_UUID.`
          : createRes.status === 422
            ? `PST.NET отклонил параметры заказа (HTTP 422${shortDetail ? `: ${shortDetail}` : ""}). Проверьте режим магазина PST_STORE_MODE.`
            : `Не удалось создать платёж в PST.NET (HTTP ${createRes.status}${shortDetail ? `: ${shortDetail}` : ""}). Деньги не списаны.`;
    return Response.json({ error: { code: "PAYMENT_UPSTREAM", message: hint } }, { status: 502 });
  }

  // Fetch public order details and payment variants (deposit addresses + amounts per network/token)
  const [variantsRes, publicOrderRes] = await Promise.all([
    fetch(`${activePrefix}/merchant/public/${encodeURIComponent(orderUuid)}/payment-variants`, {
      headers: { accept: "application/json", authorization: `Bearer ${pstSecret}` },
      signal: AbortSignal.timeout(10_000),
    }).catch(() => null),
    fetch(`${activePrefix}/merchant/public/${encodeURIComponent(orderUuid)}`, {
      headers: { accept: "application/json", authorization: `Bearer ${pstSecret}` },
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
      variantsText.slice(0, 500),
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
  });
}

export async function handlePaymentWebhook(request: Request): Promise<Response> {
  const raw = await request.text();
  if (raw.length > 1_000_000) {
    return Response.json({ error: { code: "BAD_REQUEST", message: "Слишком большое тело." } }, { status: 413 });
  }

  const stripeHeader = request.headers.get("stripe-signature");
  if (stripeHeader) {
    return Response.json(
      { error: { code: "PAYMENT_PROVIDER_STUB", message: "Stripe webhook оставлен как заглушка. Используйте PST.NET." } },
      { status: 501 },
    );
  }

  // PST.NET uses the exact same API secret key (PST_SECRET_KEY) for both Bearer auth and webhook HMAC-SHA256 signing.
  // Also support comma-separated rotation keys or optional PST_WEBHOOK_SECRET / PAYMENT_WEBHOOK_SECRET fallbacks.
  const pstSecrets = [env("PST_SECRET_KEY"), env("PST_WEBHOOK_SECRET"), env("PAYMENT_WEBHOOK_SECRET")]
    .filter((v): v is string => Boolean(v))
    .flatMap((v) => v.split(","))
    .map((v) => v.replace(/^Bearer\s+/i, "").trim())
    .filter(Boolean);

  const pstKeyId = env("PST_KEY_ID");
  const genericHeader = request.headers.get("x-signature") ?? request.headers.get("x-payment-signature");

  let trusted = false;
  if (hasPstSignatures(raw)) {
    if (pstSecrets.length === 0) {
      return Response.json(
        { error: { code: "PAYMENT_NOT_CONFIGURED", message: "Секрет PST (PST_SECRET_KEY) не задан." } },
        { status: 503 },
      );
    }
    trusted = verifyPstSignatures(raw, pstSecrets, pstKeyId);
  } else if (genericHeader) {
    const genericSecret = pstSecrets[0];
    if (!genericSecret) {
      return Response.json(
        { error: { code: "PAYMENT_NOT_CONFIGURED", message: "Секрет вебхука (PST_SECRET_KEY / PAYMENT_WEBHOOK_SECRET) не задан." } },
        { status: 503 },
      );
    }
    trusted = verifyGenericSignature(raw, genericHeader, genericSecret);
  }

  if (!trusted) {
    return Response.json({ error: { code: "BAD_SIGNATURE", message: "Подпись вебхука не сошлась." } }, { status: 401 });
  }

  const parsed = readPaidNotice(raw);
  if ("ignore" in parsed) return Response.json({ received: true, applied: false });
  if ("error" in parsed) return Response.json({ error: { code: "BAD_REQUEST", message: parsed.error } }, { status: 400 });

  const result = await markAuditPaid(parsed.notice);
  if (result === "missing") {
    return Response.json({ error: { code: "REPORT_NOT_FOUND", message: "Отчёт для этого платежа не найден." } }, { status: 404 });
  }
  return Response.json({ received: true, applied: true });
}

/**
 * Checks audit payment status. If `orderId` (PST order UUID) is provided and the audit
 * is not yet marked paid, also queries PST's public order endpoint directly so the user
 * gets instant unlock even if the webhook is slightly delayed.
 */
export async function handleAuditStatus(auditId: string, orderId?: string | null): Promise<Response> {
  if (!isAuditId(auditId)) {
    return Response.json({ error: { code: "BAD_REQUEST", message: "Некорректный audit_id." } }, { status: 400 });
  }
  let audit = await getAudit(auditId);
  if (!audit) {
    return Response.json(
      { error: { code: "REPORT_NOT_FOUND", message: "Отчёт не найден или устарел. Запустите проверку ещё раз." } },
      { status: 404, headers: { "cache-control": "no-store" } },
    );
  }

  let pstStatus: string | null = null;
  if (!audit.isPaid && orderId && isAuditId(orderId)) {
    try {
      const base = pstApiBase();
      const statusPrefixes = env("PST_API_BASE_URL")
        ? [base, `${base}/api`]
        : [base, "https://app.pst.net/api", `${base}/api/v1`];
      let res: Response | null = null;
      for (const prefix of statusPrefixes) {
        const candidate = await fetch(`${prefix}/merchant/public/${encodeURIComponent(orderId)}`, {
          headers: { accept: "application/json" },
          signal: AbortSignal.timeout(8_000),
        });
        res = candidate;
        if (candidate.status !== 404) break;
      }
      if (res?.ok) {
        const json = (await res.json()) as Record<string, unknown>;
        const orderObj =
          json.data && typeof json.data === "object" && !Array.isArray(json.data)
            ? (json.data as Record<string, unknown>)
            : json;
        if (typeof orderObj.status === "string") pstStatus = orderObj.status;
        const parsed = parsePstPublicOrderNotice(orderObj, orderId);
        if ("notice" in parsed && parsed.notice.auditId === auditId) {
          await markAuditPaid(parsed.notice);
          const refreshed = await getAudit(auditId);
          if (refreshed) audit = refreshed;
        }
      }
    } catch (error) {
      console.error("[payment] pst public status sync failed", error);
    }
  }

  return Response.json(
    { ...publicAudit(audit), ...(pstStatus ? { order_status: pstStatus } : {}) },
    { headers: { "cache-control": "no-store" } },
  );
}
