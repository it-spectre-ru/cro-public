export const STATUS_STEPS = [
  { at: 0, key: "progressScan" },
  { at: 3, key: "progressCompare" },
  { at: 6, key: "progressEstimate" },
  { at: 9, key: "progressFinalize" },
] as const;

export const PREDICTION_ERRORS = {
  AI_UNAVAILABLE: "errorUnavailable",
  INVALID_URL: "urlInvalid",
  LLM_RESPONSE_INVALID: "errorGeneric",
  LLM_UPSTREAM: "errorUnavailable",
  NETWORK: "errorNetwork",
  RATE_LIMITED: "errorRateLimit",
  SSRF_BLOCKED: "urlPrivate",
  TARGET_SITE_UNREACHABLE: "errorTarget",
  THIN_CONTENT: "errorThinContent",
  TOO_MANY_REDIRECTS: "errorRedirects",
} as const;

export const ANALYSIS_PROGRESS_INTERVAL_MS = 100;
export const ANALYSIS_FINISH_DELAY_MS = 350;
export const COUNT_UP_DURATION_MS = 380;
export const PAYMENT_STATUS_INTERVAL_MS = 4000;
export const PAYMENT_RESTORE_ATTEMPTS = 15;
export const PAYMENT_RESTORE_INTERVAL_MS = 3000;
