import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { env } from "../../lib/env.server.ts";
import type { Locale } from "@/i18n/constants";

export function reportDeliveryConfig() {
  const url = URL.parse(env("REPORT_PUBLIC_URL") ?? "");
  const key = Buffer.from(env("REPORT_CONTACT_KEY") ?? "", "hex");
  if (
    !url ||
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !url.pathname.endsWith("/") ||
    key.length !== 32
  )
    return null;

  const resendKey = env("RESEND_API_KEY");
  const from = env("REPORT_EMAIL_FROM");
  const token = env("REPORT_TELEGRAM_BOT_TOKEN");
  const name = env("REPORT_TELEGRAM_BOT_NAME");
  const webhookSecret = env("REPORT_TELEGRAM_WEBHOOK_SECRET");
  const cronSecret = env("CRON_SECRET");

  return {
    url,
    key,
    email: resendKey && from ? { key: resendKey, from } : null,
    telegram:
      token && name && /^[a-z\d_]{5,32}$/i.test(name) && webhookSecret && webhookSecret.length >= 32
        ? { token, name, webhookSecret }
        : null,
    cronSecret: cronSecret && cronSecret.length >= 32 ? cronSecret : null,
  };
}

export type DeliveryConfig = NonNullable<ReturnType<typeof reportDeliveryConfig>>;

export function deliveryOptions() {
  const config = reportDeliveryConfig();
  return {
    email: Boolean(config?.email),
    telegramBot: config?.telegram?.name ?? null,
    reminder: Boolean(config?.cronSecret),
    publicUrl: config?.url.href ?? null,
  };
}

export function reportLink(base: URL, auditId: string, locale: Locale): string {
  const url = new URL(base);
  url.searchParams.set("audit_id", auditId);
  url.searchParams.set("lang", locale);
  return url.href;
}

export function matchesSecret(actual: string | null, expected: string): boolean {
  if (!actual) return false;
  const supplied = Buffer.from(actual);
  const known = Buffer.from(expected);
  return supplied.length === known.length && timingSafeEqual(supplied, known);
}

export function recipientHash(key: Buffer, channel: string, recipient: string): string {
  return createHmac("sha256", key)
    .update(`report-recipient:${channel}:${recipient.toLowerCase()}`)
    .digest("hex");
}

export function sealRecipient(key: Buffer, recipient: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  return Buffer.concat([
    iv,
    cipher.update(recipient),
    cipher.final(),
    cipher.getAuthTag(),
  ]).toString("base64");
}

export function openRecipient(key: Buffer, ciphertext: string): string {
  const bytes = Buffer.from(ciphertext, "base64");
  const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
  decipher.setAuthTag(bytes.subarray(-16));
  return Buffer.concat([decipher.update(bytes.subarray(12, -16)), decipher.final()]).toString();
}
