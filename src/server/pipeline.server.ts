import { DEFAULT_LOCALE, type Locale } from "../i18n/constants.ts";
import type { GatedReport, PredictResponse, StepIndex } from "@/lib/predict-types";
import { saveAudit } from "./audits.server.ts";
import { CACHE_MS, RATE_LIMIT, RATE_WINDOW_MS, STEP_MESSAGES } from "./constants.ts";
import { extractFeatures } from "./extract.server.ts";
import { forecastConversion, LlmError } from "./llm.server.ts";
import { rememberGated } from "./report-vault.server.ts";
import { scrapePage, ScrapeError } from "./scrape.server.ts";
import { resolvePublicUrl, SsrfError } from "./ssrf.server.ts";

type StepHook = (step: StepIndex, message: string) => void;

const cache = new Map<string, { at: number; value: PredictResponse; gated: GatedReport }>();
const inflight = new Map<string, Promise<PredictResponse>>();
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

function empty(url: string, code: string, message: string): PredictResponse {
  return { input_url: url, report_id: null, public_report: null, error: { code, message } };
}

async function run(
  url: string,
  locale: Locale,
  onStep?: StepHook,
): Promise<{ response: PredictResponse; gated: GatedReport | null }> {
  onStep?.(1, STEP_MESSAGES[0]);
  let page;
  try {
    page = await scrapePage(url);
  } catch (cause) {
    if (cause instanceof ScrapeError) return { response: empty(url, cause.code, cause.message), gated: null };
    if (cause instanceof SsrfError) return { response: empty(url, "SSRF_BLOCKED", cause.message), gated: null };
    return { response: empty(url, "TARGET_SITE_UNREACHABLE", "Не удалось загрузить страницу."), gated: null };
  }

  onStep?.(2, STEP_MESSAGES[1]);
  const features = extractFeatures(page);
  if (features.thin_html) {
    return {
      response: empty(
        url,
        "THIN_CONTENT",
        "Страница почти не отдала текст. Похоже, её рисует только браузер. Прогноз по пустой разметке был бы выдумкой.",
      ),
      gated: null,
    };
  }

  onStep?.(3, STEP_MESSAGES[2]);
  try {
    const forecast = await forecastConversion(features, locale);
    const reportId = crypto.randomUUID();
    console.info(
      JSON.stringify({
        event: "cro_internal_reasoning",
        report_id: reportId,
        input_url: url,
        internal_reasoning: forecast.internal_reasoning,
      }),
    );
    rememberGated(reportId, forecast.gated);
    const response: PredictResponse = {
      input_url: url,
      report_id: reportId,
      public_report: {
        ...forecast.public_report,
        preview_image: features.preview_image,
        ...(page.usedNoscript && { noscript_fallback: true }),
      },
      error: null,
    };
    try {
      await saveAudit({
        id: reportId,
        targetUrl: url,
        publicReport: response.public_report!,
        gated: forecast.gated,
      });
    } catch (error) {
      console.error("[audit] save failed", error);
    }
    return { response, gated: forecast.gated };
  } catch (cause) {
    if (cause instanceof LlmError) return { response: empty(url, cause.code, cause.message), gated: null };
    return { response: empty(url, "LLM_UPSTREAM", "Не удалось собрать прогноз. Попробуйте ещё раз."), gated: null };
  }
}

export async function runPrediction(rawUrl: string, ip: string, onStep?: StepHook, locale: Locale = DEFAULT_LOCALE): Promise<PredictResponse> {
  const trimmed = rawUrl.trim();
  try {
    await resolvePublicUrl(trimmed);
  } catch (cause) {
    const message = cause instanceof SsrfError ? cause.message : "Нужен полный адрес с протоколом https://";
    const code = message.includes("внутренн") ? "SSRF_BLOCKED" : message.includes("найти домен") ? "TARGET_SITE_UNREACHABLE" : "INVALID_URL";
    return empty(trimmed || rawUrl, code, message);
  }

  const key = `${locale}:${cacheKey(trimmed)}`;
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < CACHE_MS && cached.value.report_id) {
    rememberGated(cached.value.report_id, cached.gated);
    onStep?.(1, STEP_MESSAGES[0]);
    onStep?.(2, STEP_MESSAGES[1]);
    onStep?.(3, STEP_MESSAGES[2]);
    return { ...cached.value, input_url: trimmed };
  }

  if (!allow(ip)) {
    return empty(trimmed, "RATE_LIMITED", "Слишком много проверок подряд. Подождите несколько минут.");
  }

  const pending = inflight.get(key);
  if (pending) return pending;

  const job = run(trimmed, locale, onStep)
    .then(({ response, gated }) => {
      if (!response.error && response.report_id && gated) {
        cache.set(key, { at: Date.now(), value: response, gated });
      }
      return response;
    })
    .finally(() => {
      inflight.delete(key);
    });
  inflight.set(key, job);
  return job;
}

export function statusFor(code: string): number {
  if (code === "INVALID_URL" || code === "SSRF_BLOCKED") return 400;
  if (code === "RATE_LIMITED") return 429;
  if (code === "AI_UNAVAILABLE") return 503;
  if (code === "LLM_UPSTREAM" || code === "LLM_RESPONSE_INVALID") return 502;
  return 422;
}
