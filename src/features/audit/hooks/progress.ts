import { PROGRESS_CATCH_UP_MS, PROGRESS_FINISH_MS, STATUS_STEPS } from "./constants.ts";

export type ProgressStep = keyof typeof STATUS_STEPS;

export function progressAt(step: ProgressStep, from: number, elapsed: number) {
  if (step === "done") {
    const fraction = Math.min(1, elapsed / PROGRESS_FINISH_MS);
    return from + (100 - from) * (1 - (1 - fraction) ** 3);
  }
  const { percent, limit, halfTime } = STATUS_STEPS[step];
  const start = Math.max(percent, from);
  const catchUp = (from - start) * Math.expm1(-elapsed / PROGRESS_CATCH_UP_MS);
  return from + catchUp + ((limit - start) * elapsed) / (elapsed + halfTime);
}
