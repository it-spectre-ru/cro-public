export const PREDICTION_ERRORS = {
  AI_UNAVAILABLE: "errorUnavailable",
  INVALID_JSON: "urlInvalid",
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
