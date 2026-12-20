export const STATUS_STEPS = {
  1: { percent: 0, limit: 33, halfTime: 3200, key: "progressScan" },
  2: { percent: 33, limit: 67, halfTime: 5500, key: "progressReview" },
  3: { percent: 67, limit: 99, halfTime: 7500, key: "progressEstimate" },
  done: { percent: 100, key: "progressDone" },
} as const;

export const ANALYSIS_FINISH_DELAY_MS = 350;
export const COUNT_UP_DURATION_MS = 450;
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
export const PROGRESS_TICK_MS = 16;
export const PROGRESS_CATCH_UP_MS = 850;
export const PROGRESS_FINISH_MS = 260;
export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
export const METRICS_ENABLED = import.meta.env?.VITE_AUDIT_METRICS === "true";

export const AUDIT_DRAFT_KEY = "convertly:audit-draft";
export const RETURN_SCROLL_TIMEOUT_MS = 1200;
