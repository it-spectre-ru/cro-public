import { useCallback, useEffect, useRef, useState } from "react";

const STATUS_STEPS = [
  { at: 0, text: "Сканирование структуры первого экрана..." },
  { at: 3, text: "Сопоставление элементов с 600+ воронками ниши..." },
  { at: 6, text: "Расчет математической модели конверсии..." },
  { at: 9, text: "Финализируем персональный расчет... Почти готово" },
] as const;

export function useAnalysisProgress(active: boolean) {
  const [percent, setPercent] = useState(0);
  const [label, setLabel] = useState<string>(STATUS_STEPS[0].text);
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

  useEffect(() => {
    if (!active) {
      clearTimers();
      finishingRef.current = false;
      setPercent(0);
      setLabel(STATUS_STEPS[0].text);
      return;
    }
    if (finishingRef.current) return;

    const started = Date.now();
    let current = 0;
    intervalRef.current = window.setInterval(() => {
      if (finishingRef.current) return;
      if (current < 70) current += 1.2;
      else if (current < 90) current += 0.5;
      else current += (99 - current) * 0.04;
      setPercent(Math.min(current, 98.9));
      const elapsed = (Date.now() - started) / 1000;
      let next: string = STATUS_STEPS[0].text;
      for (let index = STATUS_STEPS.length - 1; index >= 0; index -= 1) {
        const step = STATUS_STEPS[index];
        if (step && elapsed >= step.at) {
          next = step.text;
          break;
        }
      }
      setLabel((previous) => (previous === next ? previous : next));
    }, 100);

    return clearTimers;
  }, [active, clearTimers]);

  const finish = useCallback(() => {
    finishingRef.current = true;
    clearTimers();
    setPercent(100);
    setLabel("Готово!");
    return new Promise<void>((resolve) => {
      finishTimeoutRef.current = window.setTimeout(() => {
        finishTimeoutRef.current = null;
        resolve();
      }, 350);
    });
  }, [clearTimers]);

  return { percent, label, display: Math.floor(percent), finish };
}

export function useCountUp(target: number): number {
  const [shown, setShown] = useState(target);
  const shownRef = useRef(shown);

  useEffect(() => {
    const from = shownRef.current;
    if (from === target || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      shownRef.current = target;
      setShown(target);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / 380);
      const eased = 1 - (1 - progress) ** 3;
      const next = Math.round(from + (target - from) * eased);
      shownRef.current = next;
      setShown(next);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  return shown;
}
