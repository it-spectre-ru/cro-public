import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import { BLOCKED_HOSTS } from "../constants.ts";

const block = new BlockList();
block.addSubnet("0.0.0.0", 8, "ipv4");
block.addSubnet("10.0.0.0", 8, "ipv4");
block.addSubnet("100.64.0.0", 10, "ipv4");
block.addSubnet("127.0.0.0", 8, "ipv4");
block.addSubnet("169.254.0.0", 16, "ipv4");
block.addSubnet("172.16.0.0", 12, "ipv4");
block.addSubnet("192.0.0.0", 24, "ipv4");
block.addSubnet("192.0.2.0", 24, "ipv4");
block.addSubnet("192.168.0.0", 16, "ipv4");
block.addSubnet("198.18.0.0", 15, "ipv4");
block.addSubnet("198.51.100.0", 24, "ipv4");
block.addSubnet("203.0.113.0", 24, "ipv4");
block.addSubnet("224.0.0.0", 4, "ipv4");
block.addAddress("255.255.255.255", "ipv4");
block.addAddress("::1", "ipv6");
block.addAddress("::", "ipv6");
block.addSubnet("fc00::", 7, "ipv6");
block.addSubnet("fe80::", 10, "ipv6");
block.addSubnet("ff00::", 8, "ipv6");

export class SsrfError extends Error {
  readonly code: "INVALID_URL" | "SSRF_BLOCKED" | "TARGET_SITE_UNREACHABLE";
  constructor(code: SsrfError["code"], message: string) {
    super(message);
    this.code = code;
    this.name = "SsrfError";
  }
}

export function isBlockedAddress(address: string): boolean {
  const raw = address
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, "");
  const mapped = raw.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (mapped?.[1]) return isBlockedAddress(mapped[1]);
  const version = isIP(raw);
  if (version === 4) return block.check(raw, "ipv4");
  if (version === 6) return block.check(raw, "ipv6");
  return false;
}

function integerToIpv4(value: number): string | null {
  if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) return null;
  return [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255].join(".");
}

/** Decimal and hex hostnames that browsers treat as IPv4. */
export function decodeObfuscatedIp(host: string): string | null {
  const bare = host.trim().toLowerCase();
  if (/^\d+$/.test(bare)) return integerToIpv4(Number(bare));
  if (/^0x[0-9a-f]+$/i.test(bare)) return integerToIpv4(Number.parseInt(bare, 16));
  return null;
}

function hostBlockedByName(hostname: string): boolean {
  const host = hostname
    .replace(/^\[|\]$/g, "")
    .replace(/\.$/, "")
    .toLowerCase();
  if (!host) return true;
  if (BLOCKED_HOSTS.has(host)) return true;
  if (host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    return true;
  }
  return false;
}

export type ResolvedTarget = {
  url: URL;
  address: string;
  family: 4 | 6;
};

export async function resolvePublicUrl(input: string): Promise<ResolvedTarget> {
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > 2048) {
    throw new SsrfError("INVALID_URL", "Нужен полный адрес с протоколом https://");
  }
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new SsrfError("INVALID_URL", "Нужен полный адрес с протоколом https://");
  }
  if (url.protocol !== "https:") {
    throw new SsrfError("INVALID_URL", "Нужен защищённый адрес: https://");
  }
  if (url.username || url.password) {
    throw new SsrfError("INVALID_URL", "Адрес с логином и паролем проверять нельзя.");
  }
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  if (hostBlockedByName(hostname)) {
    throw new SsrfError(
      "SSRF_BLOCKED",
      "Этот адрес нельзя проверить: он указывает на внутреннюю сеть.",
    );
  }

  const obfuscated = decodeObfuscatedIp(hostname);
  if (obfuscated) {
    if (isBlockedAddress(obfuscated)) {
      throw new SsrfError(
        "SSRF_BLOCKED",
        "Этот адрес нельзя проверить: он указывает на внутреннюю сеть.",
      );
    }
    return { url, address: obfuscated, family: 4 };
  }

  if (isIP(hostname)) {
    if (isBlockedAddress(hostname)) {
      throw new SsrfError(
        "SSRF_BLOCKED",
        "Этот адрес нельзя проверить: он указывает на внутреннюю сеть.",
      );
    }
    const family = isIP(hostname) === 6 ? 6 : 4;
    return { url, address: hostname, family };
  }

  let records: { address: string; family: number }[];
  try {
    records = await lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new SsrfError("TARGET_SITE_UNREACHABLE", "Не удалось найти домен. Проверьте адрес.");
  }
  if (records.length === 0) {
    throw new SsrfError("TARGET_SITE_UNREACHABLE", "Не удалось найти домен. Проверьте адрес.");
  }
  if (records.some((record) => isBlockedAddress(record.address))) {
    throw new SsrfError(
      "SSRF_BLOCKED",
      "Этот адрес нельзя проверить: он указывает на внутреннюю сеть.",
    );
  }
  const chosen = records[0];
  if (!chosen) {
    throw new SsrfError("TARGET_SITE_UNREACHABLE", "Не удалось найти домен. Проверьте адрес.");
  }
  return {
    url,
    address: chosen.address,
    family: chosen.family === 6 ? 6 : 4,
  };
}
