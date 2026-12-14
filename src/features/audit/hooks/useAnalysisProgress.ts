import { useTranslation } from "react-i18next";
import { useCallback, useEffect, useRef, useState } from "react";
import { ANALYSIS_FINISH_DELAY_MS, ANALYSIS_PROGRESS_INTERVAL_MS, STATUS_STEPS } from "./constants";

function advanceAnalysisProgress(percent: number): number {
  if (percent < 70) return percent + 1.2;
  if (percent < 90) return percent + 0.5;
  return percent + (99 - percent) * 0.04;
}

type StatusKey = (typeof STATUS_STEPS)[number]["key"] | "progressDone";

function getAnalysisStatusKey(elapsedSeconds: number): StatusKey {
  for (let index = STATUS_STEPS.length - 1; index >= 0; index -= 1) {
    const step = STATUS_STEPS[index];
    if (step && elapsedSeconds >= step.at) return step.key;
  }
  return STATUS_STEPS[0].key;
}

function startAnalysisProgressTimer(updateProgress: (percent: number, key: StatusKey) => void) {
  const startedAt = Date.now();
  let percent = 0;

  function tick() {
    percent = advanceAnalysisProgress(percent);
    const elapsedSeconds = (Date.now() - startedAt) / 1000;
    updateProgress(Math.min(percent, 98.9), getAnalysisStatusKey(elapsedSeconds));
  }

  return window.setInterval(tick, ANALYSIS_PROGRESS_INTERVAL_MS);
}

export function useAnalysisProgress(active: boolean) {
  const { t } = useTranslation("audit");
  const [percent, setPercent] = useState(0);
  const [label, setLabel] = useState<StatusKey>(STATUS_STEPS[0].key);
  const intervalRef = useRef<number | null>(null);
  const finishTimeoutRef = useRef<number | null>(null);
  const finishingRef = useRef(false);

  const clearTimers = useCallback(() => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (finishTimeoutRef.current !== null) {
      window.clearTimeout(finishTimeoutRef.current);
      finishTimeoutRef.current = null;
    }
  }, []);

  const resetAnalysisProgress = useCallback(() => {
    clearTimers();
    finishingRef.current = false;
    setPercent(0);
    setLabel(STATUS_STEPS[0].key);
  }, [clearTimers]);

  const updateAnalysisProgress = useCallback((nextPercent: number, nextLabel: StatusKey) => {
    if (finishingRef.current) return;
    setPercent(nextPercent);
    setLabel(nextLabel);
  }, []);

  useEffect(
    function synchronizeAnalysisProgress() {
      if (!active) {
        resetAnalysisProgress();
        return;
      }
      if (finishingRef.current) return;

      intervalRef.current = startAnalysisProgressTimer(updateAnalysisProgress);
      return clearTimers;
    },
    [active, clearTimers, resetAnalysisProgress, updateAnalysisProgress],
  );

  const finish = useCallback(() => {
    finishingRef.current = true;
    clearTimers();
    setPercent(100);
    setLabel("progressDone");
    return new Promise<void>((resolve) => {
      finishTimeoutRef.current = window.setTimeout(() => {
        finishTimeoutRef.current = null;
        resolve();
      }, ANALYSIS_FINISH_DELAY_MS);
    });
  }, [clearTimers]);

  return { percent, label: t(label), display: Math.floor(percent), finish };
}
