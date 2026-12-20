import { useCallback, useEffect, useRef, useState } from "react";
import { COUNT_UP_DURATION_MS } from "./constants";

function animateCount(from: number, target: number, showCount: (value: number) => void) {
  const startedAt = performance.now();
  let frame: number;

  function drawFrame(now: number) {
    const progress = Math.min(1, (now - startedAt) / COUNT_UP_DURATION_MS);
    const easedProgress = 1 - (1 - progress) ** 3;
    showCount(Math.round(from + (target - from) * easedProgress));
    if (progress < 1) frame = requestAnimationFrame(drawFrame);
  }

  frame = requestAnimationFrame(drawFrame);
  return () => cancelAnimationFrame(frame);
}

export function useCountUp(target: number): number {
  const [shown, setShown] = useState(target);
  const shownRef = useRef(shown);

  const showCount = useCallback((value: number) => {
    shownRef.current = value;
    setShown(value);
  }, []);

  useEffect(
    function synchronizeCount() {
      const from = shownRef.current;
      if (from === target || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        showCount(target);
        return;
      }

      return animateCount(from, target, showCount);
    },
    [target, showCount],
  );

  return shown;
}
