import { resources } from "../../i18n/resources.ts";
import type { Locale } from "../../i18n/constants.ts";
import { PREDICTION_ERRORS } from "../../i18n/prediction.ts";
import type { PredictResponse } from "../../lib/predict-types.ts";

export function empty(url: string, code: string, locale: Locale): PredictResponse {
  const key = PREDICTION_ERRORS[code as keyof typeof PREDICTION_ERRORS] ?? "errorGeneric";
  return {
    input_url: url,
    report_id: null,
    public_report: null,
    error: { code, message: resources[locale].audit[key] },
  };
}

export function steps(locale: Locale) {
  const copy = resources[locale].audit;
  return [copy.progressScan, copy.progressReview, copy.progressEstimate];
}
