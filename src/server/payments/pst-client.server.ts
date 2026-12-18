import { env } from "../../lib/env.server.ts";
import type { StoredAudit } from "../reports/audits.server.ts";
import { PRO_AMOUNT_CENTS, PST_API_BASE_DEFAULT } from "../constants.ts";
import { isAuditId } from "./payment-signature.ts";

export type PstPaymentVariant = {
  network: string;
  token: string;
  precision?: number;
  address: string;
  amount: string;
  rate?: string;
};

export function pstConfig() {
  const secret = env("PST_SECRET_KEY")
    ?.replace(/^Bearer\s+/i, "")
    .trim();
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

type Config = NonNullable<ReturnType<typeof pstConfig>>;

export async function createPstOrder(config: Config, audit: StoredAudit, email: string) {
  const { base, merchantUuid, secret } = config;
  const orderPayload = buildPstOrderPayload(audit, email);
  const createRes = await fetch(`${base}/merchant/${encodeURIComponent(merchantUuid)}/order`, {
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

  const orderUuid =
    createJson?.data?.uuid ?? createJson?.uuid ?? createJson?.data?.id ?? createJson?.id;
  return {
    id: createRes.ok && typeof orderUuid === "string" && isAuditId(orderUuid) ? orderUuid : null,
    httpStatus: createRes.status,
    status: createJson?.data?.status ?? "pending",
  };
}

export async function paymentDetails({ base, secret }: Config, orderUuid: string) {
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
    console.warn("[payment] pst payment-variants empty", variantsRes?.status ?? "no-response");
  }

  const publicData =
    publicOrderRaw.data &&
    typeof publicOrderRaw.data === "object" &&
    !Array.isArray(publicOrderRaw.data)
      ? (publicOrderRaw.data as Record<string, unknown>)
      : publicOrderRaw;

  const expiresAt = typeof publicData.expires_at === "string" ? publicData.expires_at : null;
  const rawAmount = publicData.amount ?? variantsDataObj.amount ?? variantsObj.amount ?? "19.00";
  const numericAmount = Number(rawAmount);
  const displayAmount = Number.isFinite(numericAmount)
    ? numericAmount.toFixed(2)
    : String(rawAmount);
  const displayCurrency = String(
    publicData.target_currency ??
      variantsDataObj.target_currency ??
      variantsObj.target_currency ??
      "USD",
  ).toUpperCase();

  return { amount: displayAmount, currency: displayCurrency, expires_at: expiresAt, variants };
}

export async function fetchPstOrder(config: Config, orderId: string) {
  const response = await fetch(`${config.base}/merchant/public/${encodeURIComponent(orderId)}`, {
    headers: { accept: "application/json", authorization: `Bearer ${config.secret}` },
    redirect: "error",
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) return null;
  const json = (await response.json()) as Record<string, unknown>;
  // Some merchant API deployments return the order directly instead of wrapping it in data.
  const order =
    json.data && typeof json.data === "object" ? (json.data as Record<string, unknown>) : json;
  return order;
}
