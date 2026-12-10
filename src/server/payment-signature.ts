import { createHmac, timingSafeEqual } from "node:crypto";

export const PRO_AMOUNT_CENTS = 1900;
export const PRO_CURRENCY = "usd";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PST_SIGNATURE_VALUE = /^sha256=([0-9a-f]{64})$/i;
const PST_ACCEPTED_CURRENCIES = new Set(["usd", "usdt", "usdc"]);

export function isAuditId(value: string): boolean {
  return UUID.test(value);
}

function hmacHex(secret: string, payload: string): string {
  return createHmac("sha256", secret).update(payload, "utf8").digest("hex");
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length || a.length === 0) return false;
  return timingSafeEqual(a, b);
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeysDeep);
  }
  if (!isPlainRecord(value)) {
    return value;
  }
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(value).sort()) {
    sorted[key] = sortKeysDeep(value[key]);
  }
  return sorted;
}

export function hasPstSignatures(rawBody: string): boolean {
  try {
    const parsed: unknown = JSON.parse(rawBody);
    return isPlainRecord(parsed) && isPlainRecord(parsed.signatures);
  } catch {
    return false;
  }
}

/**
 * Verifies PST.NET webhook HMAC-SHA256 signatures embedded in the JSON payload:
 * {
 *   "data": { ... },
 *   "signatures": {
 *     "KEY_ID_1": "sha256=<hex>",
 *     "KEY_ID_2": "sha256=<hex>"
 *   }
 * }
 * Supports both unescaped JSON and PHP json_encode()-style escaped forward slashes (`\/`),
 * in original or canonical sorted key order, across one or more candidate API secrets.
 */
export function verifyPstSignatures(rawBody: string, secretOrSecrets: string | string[], keyId?: string): boolean {
  const secrets = (Array.isArray(secretOrSecrets) ? secretOrSecrets : [secretOrSecrets])
    .map((s) => s.trim())
    .filter(Boolean);
  if (secrets.length === 0) return false;

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return false;
  }
  if (!isPlainRecord(parsed) || !isPlainRecord(parsed.signatures)) return false;

  const signatures = parsed.signatures;
  const entries = keyId
    ? keyId in signatures
      ? [[keyId, signatures[keyId]] as const]
      : []
    : Object.entries(signatures);
  if (entries.length === 0) return false;

  const unsigned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (key !== "signatures") {
      unsigned[key] = value;
    }
  }

  const compactOriginal = JSON.stringify(unsigned);
  const compactSorted = JSON.stringify(sortKeysDeep(unsigned));
  const candidatePayloads = Array.from(
    new Set([
      compactOriginal,
      compactOriginal.replace(/\//g, "\\/"),
      compactSorted,
      compactSorted.replace(/\//g, "\\/"),
    ]),
  );

  const expectedHashes: string[] = [];
  for (const secret of secrets) {
    for (const payload of candidatePayloads) {
      expectedHashes.push(hmacHex(secret, payload));
    }
  }

  for (const [, rawSignature] of entries) {
    if (typeof rawSignature !== "string") continue;
    const match = PST_SIGNATURE_VALUE.exec(rawSignature.trim());
    if (!match) continue;
    const givenHex = match[1].toLowerCase();
    if (expectedHashes.some((expected) => safeEqual(givenHex, expected))) {
      return true;
    }
  }
  return false;
}

export function verifyGenericSignature(rawBody: string, header: string | null, secret: string): boolean {
  if (!header) return false;
  const given = header.trim().toLowerCase().replace(/^sha256=/, "");
  return safeEqual(given, hmacHex(secret, rawBody));
}

/** Stripe signature verifier (kept as stub/legacy helper; active gateway is PST). */
export function verifyStripeSignature(rawBody: string, header: string | null, secret: string, now = Date.now()): boolean {
  if (!header) return false;
  const parts = header.split(",").map((part) => part.trim());
  const timestamp = parts.find((part) => part.startsWith("t="))?.slice(2);
  const signatures = parts.filter((part) => part.startsWith("v1=")).map((part) => part.slice(3));
  if (!timestamp || signatures.length === 0) return false;
  const seconds = Number(timestamp);
  if (!Number.isFinite(seconds) || Math.abs(now / 1000 - seconds) > 300) return false;
  const expected = hmacHex(secret, `${timestamp}.${rawBody}`);
  return signatures.some((signature) => safeEqual(signature, expected));
}

export type PaidNotice = {
  eventId: string;
  auditId: string;
  paymentId: string;
  amountCents: number;
  currency: string;
  email: string | null;
  transactionId: string | null;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function parseAmountCents(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value === 19 ? 1900 : Math.round(value);
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed)) {
      return Math.round(parsed * 100);
    }
  }
  return Number.NaN;
}

function moneyOk(amountCents: number, currency: string): boolean {
  return amountCents === PRO_AMOUNT_CENTS && PST_ACCEPTED_CURRENCIES.has(currency.toLowerCase());
}

/**
 * Parses a PST.NET CryptoMerchantPublicOrder object (from either a webhook `body.data`
 * or `GET /api/merchant/public/{order}`).
 */
export function parsePstPublicOrderNotice(
  order: Record<string, unknown>,
  fallbackOrderUuid?: string,
): { notice: PaidNotice } | { error: string } | { ignore: true } {
  const status = asString(order.status)?.toLowerCase();
  if (!status) return { error: "В заказе PST отсутствует статус." };
  if (status !== "completed") return { ignore: true };

  const meta = asRecord(order.meta);
  const auditId = asString(meta?.id) ?? asString(order.order_id);
  if (!auditId || !isAuditId(auditId)) {
    return { error: "В заказе PST не найден корректный audit_id (meta.id)." };
  }

  const tx = asRecord(order.transaction);
  const currency = asString(order.target_currency) ?? asString(tx?.asset) ?? "usd";
  const amountCents = parseAmountCents(order.amount ?? tx?.amount_usd ?? tx?.amount_usdt);
  if (!moneyOk(amountCents, currency)) {
    return { error: "Сумма или валюта платежа PST не совпадает с Pro-аудитом ($19)." };
  }

  const txHash = asString(tx?.hash);
  const orderUuid = asString(order.uuid) ?? fallbackOrderUuid;
  const paymentId = orderUuid ?? txHash ?? `pst_${auditId}`;
  const eventId = txHash ? `pst_${txHash}` : `pst_${paymentId}_${status}`;
  const customer = asString(meta?.customer);
  const email = customer && customer.includes("@") ? customer : null;

  return {
    notice: {
      eventId,
      auditId,
      paymentId,
      amountCents,
      currency: currency.toLowerCase(),
      email,
      transactionId: txHash,
    },
  };
}

export function readPaidNotice(rawBody: string): { notice: PaidNotice } | { error: string } | { ignore: true } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return { error: "Тело вебхука не JSON." };
  }
  const body = asRecord(parsed);
  if (!body) return { error: "Тело вебхука не объект." };

  // 1. PST.NET Crypto Merchant webhook: { data: CryptoMerchantPublicOrder, signatures: { ... } }
  const pstData = asRecord(body.data);
  if (pstData && typeof pstData.status === "string") {
    return parsePstPublicOrderNotice(pstData);
  }

  // 2. Stripe legacy/stub format
  const stripeType = asString(body.type);
  if (stripeType) {
    if (stripeType !== "checkout.session.completed") return { ignore: true };
    const data = asRecord(body.data);
    const session = asRecord(data?.object);
    if (!session) return { error: "В событии нет сессии оплаты." };
    if (asString(session.payment_status) !== "paid") return { ignore: true };
    const metadata = asRecord(session.metadata);
    const auditId = asString(metadata?.audit_id) ?? asString(session.client_reference_id);
    const amount = typeof session.amount_total === "number" ? session.amount_total : Number.NaN;
    const currency = asString(session.currency) ?? "";
    if (!auditId || !isAuditId(auditId)) return { error: "В оплате нет audit_id." };
    if (!moneyOk(amount, currency)) return { error: "Сумма платежа не совпадает с Pro-аудитом." };
    const eventId = asString(body.id);
    const paymentId = asString(session.id);
    if (!eventId || !paymentId) return { error: "В событии нет идентификатора." };
    const details = asRecord(session.customer_details);
    return {
      notice: {
        eventId,
        auditId,
        paymentId,
        amountCents: amount,
        currency: currency.toLowerCase(),
        email: asString(details?.email) ?? asString(session.customer_email),
        transactionId: asString(session.payment_intent),
      },
    };
  }

  // 3. Generic webhook format
  const event = asString(body.event);
  if (event !== "payment.success" && event !== "payment.succeeded") return { ignore: true };
  const auditId = asString(body.audit_id);
  const paymentId = asString(body.payment_id) ?? asString(body.transaction_id);
  const currency = asString(body.currency) ?? "";
  const amountCents = parseAmountCents(body.amount);
  if (!auditId || !isAuditId(auditId) || !paymentId) return { error: "В оплате нет audit_id или payment_id." };
  if (!moneyOk(amountCents, currency)) return { error: "Сумма платежа не совпадает с Pro-аудитом." };
  return {
    notice: {
      eventId: asString(body.event_id) ?? paymentId,
      auditId,
      paymentId,
      amountCents,
      currency: currency.toLowerCase(),
      email: asString(body.email) ?? asString(body.customer_email),
      transactionId: asString(body.transaction_id),
    },
  };
}
