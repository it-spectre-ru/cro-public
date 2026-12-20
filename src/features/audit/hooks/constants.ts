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
