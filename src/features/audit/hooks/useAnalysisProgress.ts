import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { StepIndex } from "@/lib/predict-types";
import { ANALYSIS_FINISH_DELAY_MS, STATUS_STEPS } from "./constants";

export function useAnalysisProgress() {
  const { t } = useTranslation("audit");
  const [step, setStep] = useState<StepIndex | "done">(1);
  const { percent, key } = STATUS_STEPS[step];

  function start() {
    setStep(1);
  }

  function advance(next: StepIndex) {
    setStep((current) => (current === "done" || current >= next ? current : next));
  }

  function finish() {
    setStep("done");
    return new Promise<void>((resolve) => window.setTimeout(resolve, ANALYSIS_FINISH_DELAY_MS));
  }

  return { percent, label: t(key), start, advance, finish };
}
