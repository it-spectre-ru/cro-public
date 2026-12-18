import { saveAudit } from "../reports/audits.server.ts";
import { DEFAULT_LOCALE, type Locale } from "../../i18n/constants.ts";
import type { GatedReport, PredictResponse, StepIndex } from "@/lib/predict-types";
import { analyze, empty } from "./analyze.server.ts";
import { CACHE_MS, RATE_LIMIT, RATE_WINDOW_MS, STEP_MESSAGES } from "../constants.ts";
import { rememberGated } from "../reports/report-vault.server.ts";
import { resolvePublicUrl, SsrfError } from "../scraping/ssrf.server.ts";

export type StepHook = (step: StepIndex, message: string) => void;
export type Prediction = { response: PredictResponse; gated: GatedReport | null };

const cache = new Map<string, { at: number; prediction: Prediction }>();
const inflight = new Map<string, Promise<Prediction>>();
const hits = new Map<string, number[]>();

function cacheKey(url: string): string {
  const parsed = new URL(url);
  parsed.hash = "";
  parsed.hostname = parsed.hostname.toLowerCase();
  if (parsed.pathname !== "/" && parsed.pathname.endsWith("/")) {
    parsed.pathname = parsed.pathname.slice(0, -1);
  }
  return parsed.toString();
}

function allow(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((stamp) => now - stamp < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) {
    hits.set(ip, recent);
    return false;
  }
  recent.push(now);
  hits.set(ip, recent);
  return true;
}

async function savePrediction(
  { response, gated }: Prediction,
  url: string,
): Promise<PredictResponse> {
  if (!response.public_report || !gated) return { ...response, input_url: url };

  const reportId = crypto.randomUUID();
  try {
    await saveAudit({ id: reportId, targetUrl: url, publicReport: response.public_report, gated });
    rememberGated(reportId);
    return { ...response, input_url: url, report_id: reportId };
  } catch (error) {
    console.error("[audit] save failed", error);
    return empty(url, "PREDICT_INTERNAL", "Не удалось сохранить отчёт. Попробуйте ещё раз.");
  }
}

export async function runPrediction(
  rawUrl: string,
  ip: string,
  onStep?: StepHook,
  locale: Locale = DEFAULT_LOCALE,
): Promise<PredictResponse> {
  const trimmed = rawUrl.trim();
  try {
    await resolvePublicUrl(trimmed);
  } catch (cause) {
    const message =
      cause instanceof SsrfError ? cause.message : "Нужен полный адрес с протоколом https://";
    const code = message.includes("внутренн")
      ? "SSRF_BLOCKED"
      : message.includes("найти домен")
        ? "TARGET_SITE_UNREACHABLE"
        : "INVALID_URL";
    return empty(trimmed || rawUrl, code, message);
  }

  if (!allow(ip)) {
    return empty(
      trimmed,
      "RATE_LIMITED",
      "Слишком много проверок подряд. Подождите несколько минут.",
    );
  }

  const key = `${locale}:${cacheKey(trimmed)}`;
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < CACHE_MS) {
    onStep?.(1, STEP_MESSAGES[0]);
    onStep?.(2, STEP_MESSAGES[1]);
    onStep?.(3, STEP_MESSAGES[2]);
    return savePrediction(cached.prediction, trimmed);
  }

  const pending = inflight.get(key);
  if (pending) return savePrediction(await pending, trimmed);

  const job = analyze(trimmed, locale, onStep)
    .then((prediction) => {
      if (prediction.response.public_report && prediction.gated?.extended?.screens.length === 2) {
        // Screenshots are retained in the private audit. Bound the short-lived reuse cache.
        if (cache.size >= 24) cache.delete(cache.keys().next().value!);
        cache.set(key, { at: Date.now(), prediction });
      }
      return prediction;
    })
    .finally(() => {
      inflight.delete(key);
    });
  inflight.set(key, job);
  return savePrediction(await job, trimmed);
}
