import type { TFunction } from "i18next";
import type { Locale } from "@/i18n";
import type { ZoneStatus } from "@/lib/predict-types";
import {
  DIGITS_ONLY_RE,
  HIGH_ZONE_RE,
  HOST_BRACKET_END_RE,
  HOST_BRACKET_START_RE,
  JARGON_SENTENCE_RE,
  LEAD_CATEGORY_RE,
  LOW_ZONE_RE,
  MID_ZONE_RE,
  MUTED_ZONE_RE,
  PRIVATE_HOST_RE,
  RATE_NUMBER_RE,
  READER_REPLACEMENTS,
  NUMBER_FORMATTERS,
  POINT_FORMATTERS,
  SAAS_CATEGORY_RE,
  SENTENCE_SPLIT_RE,
  SHOP_CATEGORY_RE,
  SIGNUP_CATEGORY_RE,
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

export function safeCheckoutUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol === "https:") return true;
    return (
      url.protocol === "http:" && (url.hostname === "127.0.0.1" || url.hostname === "localhost")
    );
  } catch {
    return false;
  }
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

export function displayPercent(value: string, locale: Locale): string {
  return locale === "ru"
    ? value.replace(/(\d)\.(\d)/g, "$1,$2")
    : value.replace(/(\d),(\d)/g, "$1.$2");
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

export function parseRate(value: string): number | null {
  const match = value.replace(/\s/g, "").replace(",", ".").match(RATE_NUMBER_RE);
  if (!match?.[1]) return null;
  const number = Number(match[1]);
  return Number.isFinite(number) ? number : null;
}

function parseVisits(raw: string): number | null {
  if (!DIGITS_ONLY_RE.test(raw)) return null;
  const number = Number(raw);
  if (!Number.isFinite(number) || number < 1000 || number > 50_000_000) return null;
  return number;
}

export function formatInt(value: number, locale: Locale): string {
  return NUMBER_FORMATTERS[locale].format(value);
}

function actionKey(category: string) {
  const text = category.toLowerCase();
  if (SHOP_CATEGORY_RE.test(text)) return "shopAction";
  if (SAAS_CATEGORY_RE.test(text)) return "trialAction";
  if (SIGNUP_CATEGORY_RE.test(text)) return "signupAction";
  if (LEAD_CATEGORY_RE.test(text)) return "leadAction";
  return "conversionAction";
}

function zoneBlame(titles: string[], t: TFunction<"report">): string {
  const [first, second] = titles.map((title) => title.toLowerCase());
  if (!first) return t("weakNone");
  return second ? t("weakTwo", { first, second }) : t("weakOne", { first });
}

function marketStance(
  predicted: number | null,
  median: number | null,
  t: TFunction<"report">,
): string {
  if (predicted === null || median === null) return t("stanceUnknown");
  const delta = predicted - median;
  if (delta <= -0.4) return t("stanceBelow");
  if (delta >= 0.4) return t("stanceAbove");
  return t("stanceAverage");
}

export function verdictText(
  input: {
    predictedLabel: string;
    highLabel: string;
    medianLabel: string;
    weakTitles: string[];
  },
  locale: Locale,
  t: TFunction<"report">,
): string {
  const predicted = parseRate(input.predictedLabel);
  const high = parseRate(input.highLabel);
  const median = parseRate(input.medianLabel);
  const stance = marketStance(predicted, median, t);
  const gap = predicted !== null && high !== null ? high - predicted : 0;
  if (gap > 0.049) {
    return t("verdictGap", {
      stance,
      gap: POINT_FORMATTERS[locale].format(gap),
      areas: zoneBlame(input.weakTitles, t),
    });
  }
  return t("verdictNoGap", { stance });
}

export function hostOf(value: string): string {
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return value;
  }
}

export type LossCalculationBase = {
  category: string;
  predicted: number | null;
  target: number | null;
  targetLabel: string;
  ownFormatted: string;
  benchFormatted: string;
};

export function computeLossView(
  base: LossCalculationBase,
  visitsRaw: string,
  t: TFunction<"report">,
): { amount: string; detail: string; count: number | null; unit: string | null } {
  const blank = (amount: string, detail: string) => ({ amount, detail, count: null, unit: null });
  const visits = parseVisits(visitsRaw);
  if (visits === null) {
    return blank(t("visitsMissing"), t("visitsMissingDetail"));
  }
  const { category, predicted, target, targetLabel, ownFormatted, benchFormatted } = base;
  if (predicted === null || target === null || targetLabel === "—") {
    return blank(t("targetMissing"), t("targetMissingDetail"));
  }
  const gap = target - predicted;
  const count = Math.round((gap / 100) * visits);
  const rates = { current: ownFormatted, potential: benchFormatted };
  if (gap > 0.049) {
    const detail = t("lossDetail", rates);
    if (count < 1) return blank(t("lossBelowOne"), detail);
    return { amount: "", detail, count, unit: t(actionKey(category), { count }) };
  }
  return blank(t("noLoss"), t("noLossDetail", rates));
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
