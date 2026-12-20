import { useEffect, useRef, useState, type RefObject } from "react";
import { progressAt, type ProgressStep } from "./progress";
import { PROGRESS_TICK_MS, REDUCED_MOTION_QUERY, STATUS_STEPS } from "./constants";

function animateProgress(
  step: ProgressStep,
  track: HTMLDivElement,
  position: RefObject<number>,
  show: (value: number) => void,
) {
  const motion = window.matchMedia(REDUCED_MOTION_QUERY);
  let timer: number | undefined;

  function update(value: number) {
    const percent = Math.floor(value);
    if (percent !== Math.floor(position.current)) show(percent);
    position.current = value;
    track.style.setProperty("--progress-offset", value - 100 + "%");
  }

  function start() {
    window.clearTimeout(timer);
    const from = position.current;
    if (motion.matches) {
      update(Math.max(from, STATUS_STEPS[step].percent));
      return;
    }
    const started = performance.now();
    function tick() {
      const value = progressAt(step, from, performance.now() - started);
      update(value);
      if (value < 100) timer = window.setTimeout(tick, PROGRESS_TICK_MS);
    }
    timer = window.setTimeout(tick, PROGRESS_TICK_MS);
  }

  start();
  motion.addEventListener("change", start);
  return () => {
    window.clearTimeout(timer);
    motion.removeEventListener("change", start);
  };
}

export function useProgressBar(step: ProgressStep) {
  const track = useRef<HTMLDivElement>(null);
  const position = useRef(0);
  const [percent, setPercent] = useState(0);

  useEffect(() => {
    if (track.current) return animateProgress(step, track.current, position, setPercent);
  }, [step]);

  return { track, percent };
}
