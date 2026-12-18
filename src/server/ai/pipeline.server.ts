import { reportV2Enabled } from "../reports/version.ts";
import { AuditTrace, metricsEnabled, record } from "../metrics.server.ts";
import { empty, steps } from "./prediction-copy.ts";
import { saveAudit } from "../reports/audits.server.ts";
import { DEFAULT_LOCALE, type Locale } from "../../i18n/constants.ts";
import type { GatedReport, PredictResponse, StepIndex } from "@/lib/predict-types";
import { analyze } from "./analyze.server.ts";
import { CACHE_MS, RATE_LIMIT, RATE_WINDOW_MS } from "../constants.ts";
import { rememberGated } from "../reports/report-vault.server.ts";
import { resolvePublicUrl, SsrfError } from "../scraping/ssrf.server.ts";

export type StepHook = (step: StepIndex, message: string) => void;
export type Prediction = { response: PredictResponse; gated: GatedReport | null };

const cache = new Map<string, { at: number; prediction: Prediction }>();
type Flight = {
  trace?: AuditTrace;
  job: Promise<Prediction>;
  listeners: Set<StepHook>;
  history: Parameters<StepHook>[];
};
const inflight = new Map<string, Flight>();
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
  // Successful hits move a key to the end, so expired entries form a prefix.
  for (const [key, stamps] of hits) {
    if (now - stamps[stamps.length - 1] < RATE_WINDOW_MS) break;
    hits.delete(key);
  }
  const recent = (hits.get(ip) ?? []).filter((stamp) => now - stamp < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) {
    hits.set(ip, recent);
    return false;
  }
  hits.delete(ip);
  if (hits.size >= 10000) hits.delete(hits.keys().next().value!);
  recent.push(now);
  hits.set(ip, recent);
  return true;
}

async function savePrediction(
  { response, gated }: Prediction,
  url: string,
  locale: Locale,
  trace?: AuditTrace,
): Promise<PredictResponse> {
  if (!response.public_report || !gated) return { ...response, input_url: url };

  const reportId = trace?.auditId ?? crypto.randomUUID();
  try {
    await saveAudit({ id: reportId, targetUrl: url, publicReport: response.public_report, gated });
    rememberGated(reportId);
    return { ...response, input_url: url, report_id: reportId };
  } catch (error) {
    console.error("[audit] save failed", error);
    return empty(url, "PREDICT_INTERNAL", locale);
  }
}

export async function runPrediction(
  rawUrl: string,
  ip: string,
  onStep?: StepHook,
  locale: Locale = DEFAULT_LOCALE,
): Promise<PredictResponse> {
  const trace = metricsEnabled() ? new AuditTrace() : undefined;
  const start = performance.now();
  const response = await predict(rawUrl, ip, onStep, locale, trace);
  if (!trace) return response;
  record("prediction_finished", {
    ...trace.metrics,
    total_ms: Math.round(performance.now() - start),
    error: response.error?.code,
  });
  const { trace_id, ...metrics } = trace.metrics;
  return { ...response, trace_id, metrics };
}

async function predict(
  rawUrl: string,
  ip: string,
  onStep: StepHook | undefined,
  locale: Locale,
  trace?: AuditTrace,
) {
  const trimmed = rawUrl.trim();
  try {
    await resolvePublicUrl(trimmed);
  } catch (cause) {
    return empty(
      trimmed || rawUrl,
      cause instanceof SsrfError ? cause.code : "INVALID_URL",
      locale,
    );
  }
  if (!allow(ip)) return empty(trimmed, "RATE_LIMITED", locale);
  const now = Date.now();
  for (const [key, entry] of cache) {
    if (now - entry.at >= CACHE_MS) cache.delete(key);
  }
  const key = `${reportV2Enabled() ? "v2" : "v1"}:${locale}:${cacheKey(trimmed)}`;
  const cached = cache.get(key);
  if (cached) {
    if (trace) trace.forecastHit = true;
    const messages = steps(locale);
    for (const step of [1, 2, 3] as const) onStep?.(step, messages[step - 1]);
    return savePrediction(cached.prediction, trimmed, locale, trace);
  }
  const pending = inflight.get(key);
  if (pending) {
    if (trace) trace.shared = pending.trace?.trace_id;
    if (onStep) {
      for (const event of pending.history) onStep(...event);
      pending.listeners.add(onStep);
    }
    return savePrediction(await pending.job, trimmed, locale, trace);
  }
  const history: Flight["history"] = [];
  const listeners = new Set<StepHook>();
  if (onStep) listeners.add(onStep);
  const job = analyze(
    trimmed,
    locale,
    (...event) => {
      history.push(event);
      for (const listener of listeners) {
        try {
          listener(...event);
        } catch {
          listeners.delete(listener);
        }
      }
    },
    trace,
  )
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
  inflight.set(key, { job, history, listeners, trace });
  return savePrediction(await job, trimmed, locale, trace);
}
