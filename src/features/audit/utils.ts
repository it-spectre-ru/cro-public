import type { TFunction } from "i18next";
import type { Locale } from "@/i18n";
import type { ZoneStatus } from "@/lib/predict-types";
import {
  HIGH_ZONE_RE,
  HOST_BRACKET_END_RE,
  HOST_BRACKET_START_RE,
  JARGON_SENTENCE_RE,
  LOW_ZONE_RE,
  MID_ZONE_RE,
  MUTED_ZONE_RE,
  PRIVATE_HOST_RE,
  READER_REPLACEMENTS,
  SENTENCE_SPLIT_RE,
  UNMEASURED_TECH_RE,
} from "./constants";

type ZoneTone = "low" | "mid" | "high" | "muted";

export function validateUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "urlMissing";
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return "urlInvalid";
  }
  if (url.protocol !== "https:") return "urlInsecure";
  const host = url.hostname
    .toLowerCase()
    .replace(HOST_BRACKET_START_RE, "")
    .replace(HOST_BRACKET_END_RE, "");
  if (PRIVATE_HOST_RE.test(host)) {
    return "urlPrivate";
  }
  if (!host.includes(".")) {
    return "urlNoDomain";
  }
  return null;
}

export function readerText(value: string, locale: Locale): string {
  const filtered = value
    .split(SENTENCE_SPLIT_RE)
    .filter((sentence) => !JARGON_SENTENCE_RE.test(sentence))
    .join(" ");
  if (locale === "en") return filtered.trim();
  let result = filtered;
  for (const [pattern, replacement] of READER_REPLACEMENTS) {
    result = result.replace(pattern, replacement);
  }
  return result.trim();
}

function techUnmeasured(label: string, diagnosis: string): boolean {
  return UNMEASURED_TECH_RE.test(`${label} ${diagnosis}`);
}

export function presentedZone(
  zone: {
    id: string;
    status: ZoneStatus;
    label: string;
    diagnosis: string;
  },
  contentLocale: Locale,
  t: TFunction<"report">,
): {
  label: string;
  tone: ZoneTone;
  diagnosis: string;
} {
  const unmeasured = zone.id === "tech" && techUnmeasured(zone.label, zone.diagnosis);
  if (unmeasured) {
    return {
      label: t("techUnmeasured"),
      tone: "muted",
      diagnosis: t("techDiagnosis"),
    };
  }
  const label = readerText(zone.label, contentLocale);
  return {
    label,
    tone: zoneTone(zone.status, label),
    diagnosis: readerText(zone.diagnosis, contentLocale),
  };
}

function zoneTone(status: ZoneStatus, label: string): ZoneTone {
  const text = label.toLowerCase();
  if (MUTED_ZONE_RE.test(text)) return "muted";
  if (status === "bad" || LOW_ZONE_RE.test(text)) return "low";
  if (status === "risk" || MID_ZONE_RE.test(text)) return "mid";
  if (status === "good" || HIGH_ZONE_RE.test(text)) return "high";
  return "muted";
}

export function hostOf(value: string): string {
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return value;
  }
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
