import { DEFAULT_LOCALE, type Locale } from "../i18n/constants.ts";
import type { GatedReport, PredictResponse, StepIndex } from "@/lib/predict-types";
import { inspectScreens } from "./visual.server.ts";
import { saveAudit } from "./audits.server.ts";
import { MIN_PAGE_TEXT_LENGTH, CACHE_MS, RATE_LIMIT, RATE_WINDOW_MS, STEP_MESSAGES } from "./constants.ts";
import { extractFeatures } from "./extract.server.ts";
import { forecastConversion, LlmError } from "./llm.server.ts";
import { rememberGated } from "./report-vault.server.ts";
import { scrapePage, ScrapeError } from "./scrape.server.ts";
import { resolvePublicUrl, SsrfError } from "./ssrf.server.ts";

type StepHook = (step: StepIndex, message: string) => void;
type Prediction = { response: PredictResponse; gated: GatedReport | null };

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

function empty(url: string, code: string, message: string): PredictResponse {
  return { input_url: url, report_id: null, public_report: null, error: { code, message } };
}

async function run(
  url: string,
  locale: Locale,
  onStep?: StepHook,
): Promise<Prediction> {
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
  const captures = await inspectScreens(page.finalUrl);
  const rendered = captures.find(screen => screen.text.length >= MIN_PAGE_TEXT_LENGTH);
  const features = extractFeatures(rendered?.dom ? { ...page, html: rendered.dom } : page);
  if (rendered) {
    features.text_excerpt = rendered.text;
    features.thin_html = false;
    features.notes = features.notes.filter(note => !note.startsWith("Видимого текста почти нет"));
  }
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
    const forecast = await forecastConversion(features, locale, captures.map(({ text, dom, ...screen }) => screen));
    console.info(
      JSON.stringify({
        event: "cro_internal_reasoning",
        input_url: url,
        internal_reasoning: forecast.internal_reasoning,
      }),
    );
    const response: PredictResponse = {
      input_url: url,
      report_id: null,
      public_report: {
        ...forecast.public_report,
        preview_image: features.preview_image,
        capture_status: captures.length === 2 ? "both" : captures[0]?.device ?? "unavailable",
        ...(page.usedNoscript && { noscript_fallback: true }),
      },
      error: null,
    };
    return { response, gated: forecast.gated };
  } catch (cause) {
    if (cause instanceof LlmError) return { response: empty(url, cause.code, cause.message), gated: null };
    return { response: empty(url, "LLM_UPSTREAM", "Не удалось собрать прогноз. Попробуйте ещё раз."), gated: null };
  }
}

async function savePrediction({ response, gated }: Prediction, url: string): Promise<PredictResponse> {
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

export async function runPrediction(rawUrl: string, ip: string, onStep?: StepHook, locale: Locale = DEFAULT_LOCALE): Promise<PredictResponse> {
  const trimmed = rawUrl.trim();
  try {
    await resolvePublicUrl(trimmed);
  } catch (cause) {
    const message = cause instanceof SsrfError ? cause.message : "Нужен полный адрес с протоколом https://";
    const code = message.includes("внутренн") ? "SSRF_BLOCKED" : message.includes("найти домен") ? "TARGET_SITE_UNREACHABLE" : "INVALID_URL";
    return empty(trimmed || rawUrl, code, message);
  }

  if (!allow(ip)) {
    return empty(trimmed, "RATE_LIMITED", "Слишком много проверок подряд. Подождите несколько минут.");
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

  const job = run(trimmed, locale, onStep)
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

export function statusFor(code: string): number {
  if (code === "INVALID_URL" || code === "SSRF_BLOCKED") return 400;
  if (code === "RATE_LIMITED") return 429;
  if (code === "AI_UNAVAILABLE") return 503;
  if (code === "PREDICT_INTERNAL") return 500;
  if (code === "LLM_UPSTREAM" || code === "LLM_RESPONSE_INVALID") return 502;
  return 422;
}
