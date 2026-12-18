import { createHmac, timingSafeEqual } from "node:crypto";
import {
  PRO_AMOUNT_CENTS,
  PST_ACCEPTED_CURRENCIES,
  PST_SIGNATURE_VALUE,
  UUID,
} from "../constants.ts";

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
export function verifyPstSignatures(
  rawBody: string,
  secretOrSecrets: string | string[],
  keyId?: string,
): boolean {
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
    ? Object.hasOwn(signatures, keyId)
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
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

// PST can pad the fractional part to eight places. Match decimal digits
// without rounding fractions of a cent into the expected price.
function matchesProPrice(value: unknown): boolean {
  const amount = typeof value === "number" ? String(value) : asString(value);
  if (!amount || !/^\d+(?:\.\d{1,8})?$/.test(amount)) return false;
  const [whole, fraction = ""] = amount.split(".");
  if (/[1-9]/.test(fraction.slice(2))) return false;
  const cents = whole + fraction.slice(0, 2).padEnd(2, "0");
  return cents.replace(/^0+(?=\d)/, "") === String(PRO_AMOUNT_CENTS);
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
  if (!status) return { error: "PST_STATUS_MISSING" };
  if (status !== "completed") return { ignore: true };

  const meta = asRecord(order.meta);
  const auditId = asString(meta?.id) ?? asString(order.order_id);
  if (!auditId || !isAuditId(auditId)) {
    return { error: "PST_AUDIT_INVALID" };
  }

  const tx = asRecord(order.transaction);
  const currency = asString(order.target_currency) ?? "";
  if (!matchesProPrice(order.amount) || !PST_ACCEPTED_CURRENCIES.has(currency.toLowerCase())) {
    return { error: "PST_AMOUNT_OR_CURRENCY_MISMATCH" };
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
      amountCents: PRO_AMOUNT_CENTS,
      currency: currency.toLowerCase(),
      email,
      transactionId: txHash,
    },
  };
}
