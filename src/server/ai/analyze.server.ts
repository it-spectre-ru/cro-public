import { reportV2Enabled } from "../reports/version.ts";
import { signalNames } from "../scraping/signals.ts";
import { record, type AuditTrace } from "../metrics.server.ts";
import type { Locale } from "../../i18n/constants.ts";
import type { PredictResponse } from "@/lib/predict-types";
import { MIN_PAGE_TEXT_LENGTH } from "../constants.ts";
import { SsrfError } from "../scraping/ssrf.server.ts";
import type { StepHook, Prediction } from "./pipeline.server.ts";
import { inspectScreens } from "../scraping/visual.server.ts";
import { extractFeatures } from "../scraping/extract.server.ts";
import { forecastConversion, structuredForecast, LlmError } from "./llm.server.ts";
import { scrapePage, ScrapeError } from "../scraping/scrape.server.ts";

import { empty, steps } from "./prediction-copy.ts";

export async function analyze(
  url: string,
  locale: Locale,
  onStep?: StepHook,
  trace?: AuditTrace,
): Promise<Prediction> {
  const messages = steps(locale);
  onStep?.(1, messages[0]);
  let page;
  try {
    page = await (trace ? trace.measure("fetch", () => scrapePage(url)) : scrapePage(url));
  } catch (cause) {
    if (cause instanceof ScrapeError || cause instanceof SsrfError)
      return { response: empty(url, cause.code, locale), gated: null };
    return {
      response: empty(url, "TARGET_SITE_UNREACHABLE", locale),
      gated: null,
    };
  }

  onStep?.(2, messages[1]);
  const inspect = () => inspectScreens(page.finalUrl);
  const captures = await (trace ? trace.measure("visual", inspect) : inspect());
  if (trace && captures.length)
    record("visual_ready", {
      trace_id: trace.trace_id,
      visual_ms: trace.durations.visual,
      screens: captures.length,
    });
  const parsed = trace?.start("parse");
  const rendered = captures.find((screen) => screen.text.length >= MIN_PAGE_TEXT_LENGTH);
  const features = extractFeatures(
    rendered?.dom ? { ...page, html: rendered.dom } : page,
    rendered?.text,
    rendered?.dom ? page.html : undefined,
  );
  parsed?.(true);
  if (features.thin_html) {
    return {
      response: empty(url, "THIN_CONTENT", locale),
      gated: null,
    };
  }

  onStep?.(3, messages[2]);
  try {
    const screens = captures.map(({ text: _text, dom: _dom, ...screen }) => screen);
    const forecast = reportV2Enabled()
      ? await structuredForecast(
          features,
          locale,
          screens,
          signalNames(page.html).filter((name) => name === "Yandex Maps"),
          trace,
        )
      : await forecastConversion(features, locale, screens, trace);
    if (trace) record("llm_ready", { trace_id: trace.trace_id, llm_ms: trace.durations.llm });
    if (forecast.internal_reasoning.length)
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
    if (cause instanceof LlmError) return { response: empty(url, cause.code, locale), gated: null };
    return {
      response: empty(url, "LLM_UPSTREAM", locale),
      gated: null,
    };
  }
}
