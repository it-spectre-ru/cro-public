export const STATUS_STEPS = {
  1: { percent: 0, key: "progressScan" },
  2: { percent: 33, key: "progressReview" },
  3: { percent: 67, key: "progressEstimate" },
  done: { percent: 100, key: "progressDone" },
} as const;

export const ANALYSIS_FINISH_DELAY_MS = 350;
export const COUNT_UP_DURATION_MS = 380;
export const PAYMENT_STATUS_INTERVAL_MS = 4000;
export const PAYMENT_RESTORE_ATTEMPTS = 15;
export const PAYMENT_RESTORE_INTERVAL_MS = 3000;
export const COPY_FEEDBACK_MS = 2000;
export const EXAMPLE_CACHE_MS = 30 * 60 * 1000;
export const RESULT_FOCUS_MS = 50;
export const INPUT_FOCUS_MS = 30;
export const EMAIL_TIMEOUT_MS = 12000;
export const PDF_REVOKE_MS = 60000;
export const VIEW_THRESHOLD = 0.3;
export const MIN_SWIPE_PX = 32;
export const METRICS_ENABLED = import.meta.env.VITE_AUDIT_METRICS === "true";
