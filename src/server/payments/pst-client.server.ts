import { z } from "zod";
import type { Locale } from "../../i18n/constants.ts";
import { env } from "../../lib/env.server.ts";
import type { AuditHeader } from "../reports/audits.server.ts";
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

function buildPstOrderPayload(
  audit: AuditHeader,
  email: string,
  locale: Locale,
): Record<string, unknown> {
  const amount = (PRO_AMOUNT_CENTS / 100).toFixed(2);
  const mode = (env("PST_STORE_MODE") ?? "convert_to_usd").toLowerCase();
  const explicitNetwork = env("PST_TARGET_NETWORK");
  const explicitCurrency = env("PST_TARGET_CURRENCY");
  const explicitAllowConv = env("PST_ALLOW_CONVERSION");

  const payload: Record<string, unknown> = {
    order: {
      id: audit.id,
      product: locale === "en" ? "Pro conversion audit" : "Pro-аудит конверсии",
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

export type Config = NonNullable<ReturnType<typeof pstConfig>>;

export async function createPstOrder(
  config: Config,
  audit: AuditHeader,
  email: string,
  locale: Locale,
) {
  const { base, merchantUuid, secret } = config;
  const orderPayload = buildPstOrderPayload(audit, email, locale);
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

const field = z.string().trim().min(1);
const positive = z
  .union([field.regex(/^\d+(?:\.\d+)?$/), z.number()])
  .refine((value) => Number.isFinite(Number(value)) && Number(value) > 0)
  .transform(String);
const variant = z.object({
  network: field,
  token: field,
  address: field,
  amount: positive,
  precision: z.number().int().nonnegative().optional(),
  rate: z
    .union([field, z.number()])
    .nullish()
    .transform((v) => (v == null ? undefined : String(v))),
});
const record = z.record(z.string(), z.unknown());

export function parseVariants(raw: unknown) {
  const root = record.safeParse(raw).data ?? {};
  const nested = record.safeParse(root.data).data ?? {};
  const list =
    [
      raw,
      root.variants,
      root.payment_variants,
      root.data,
      nested.variants,
      nested.payment_variants,
    ].find(Array.isArray) ?? [];
  const variants: PstPaymentVariant[] = [];
  for (const value of list) {
    const item = record.safeParse(value).data;
    if (!item) continue;
    const parsed = variant.safeParse({
      ...item,
      network: item.network ?? item.chain,
      token: item.token ?? item.currency ?? item.asset,
      address: item.address ?? item.deposit_address ?? item.wallet,
    });
    if (parsed.success) variants.push(parsed.data);
  }
  return {
    variants,
    amount: nested.amount ?? root.amount,
    currency: nested.target_currency ?? root.target_currency,
  };
}

export async function paymentDetails(
  config: Config,
  orderUuid: string,
  order: Record<string, unknown>,
) {
  const res = await fetch(
    `${config.base}/merchant/public/${encodeURIComponent(orderUuid)}/payment-variants`,
    {
      headers: { accept: "application/json", authorization: `Bearer ${config.secret}` },
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    },
  );
  if (!res.ok) throw new Error("PST variants unavailable");
  const parsed = parseVariants(await res.json());
  if (!parsed.variants.length) throw new Error("No usable PST payment variants");
  const amount = positive.parse(order.amount ?? parsed.amount ?? PRO_AMOUNT_CENTS / 100);
  const currency = field.parse(order.target_currency ?? parsed.currency ?? "USD").toUpperCase();
  return {
    amount: Number(amount).toFixed(2),
    currency,
    expires_at: typeof order.expires_at === "string" ? order.expires_at : null,
    variants: parsed.variants,
  };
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
