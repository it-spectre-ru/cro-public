import type { Locale } from "../../i18n/constants.ts";
import type { PredictResponse } from "@/lib/predict-types";
import { MIN_PAGE_TEXT_LENGTH, STEP_MESSAGES } from "../constants.ts";
import { SsrfError } from "../scraping/ssrf.server.ts";
import type { StepHook, Prediction } from "./pipeline.server.ts";
import { inspectScreens } from "../scraping/visual.server.ts";
import { extractFeatures } from "../scraping/extract.server.ts";
import { forecastConversion, LlmError } from "./llm.server.ts";
import { scrapePage, ScrapeError } from "../scraping/scrape.server.ts";

export function empty(url: string, code: string, message: string): PredictResponse {
  return { input_url: url, report_id: null, public_report: null, error: { code, message } };
}

export async function analyze(url: string, locale: Locale, onStep?: StepHook): Promise<Prediction> {
  onStep?.(1, STEP_MESSAGES[0]);
  let page;
  try {
    page = await scrapePage(url);
  } catch (cause) {
    if (cause instanceof ScrapeError)
      return { response: empty(url, cause.code, cause.message), gated: null };
    if (cause instanceof SsrfError)
      return { response: empty(url, "SSRF_BLOCKED", cause.message), gated: null };
    return {
      response: empty(url, "TARGET_SITE_UNREACHABLE", "Не удалось загрузить страницу."),
      gated: null,
    };
  }

  onStep?.(2, STEP_MESSAGES[1]);
  const captures = await inspectScreens(page.finalUrl);
  const rendered = captures.find((screen) => screen.text.length >= MIN_PAGE_TEXT_LENGTH);
  const features = extractFeatures(rendered?.dom ? { ...page, html: rendered.dom } : page);
  if (rendered) {
    features.text_excerpt = rendered.text;
    features.thin_html = false;
    features.notes = features.notes.filter((note) => !note.startsWith("Видимого текста почти нет"));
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
    const forecast = await forecastConversion(
      features,
      locale,
      captures.map(({ text: _text, dom: _dom, ...screen }) => screen),
    );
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
        capture_status: captures.length === 2 ? "both" : (captures[0]?.device ?? "unavailable"),
        ...(page.usedNoscript && { noscript_fallback: true }),
      },
      error: null,
    };
    return { response, gated: forecast.gated };
  } catch (cause) {
    if (cause instanceof LlmError)
      return { response: empty(url, cause.code, cause.message), gated: null };
    return {
      response: empty(url, "LLM_UPSTREAM", "Не удалось собрать прогноз. Попробуйте ещё раз."),
      gated: null,
    };
  }
}
