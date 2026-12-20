import { MIN_SWIPE_PX, VIEW_THRESHOLD } from "./constants";
import { useCallback, useEffect, useRef, useState, type TouchEvent } from "react";
import { scrollBehavior, trackNiche } from "./niche";

function observePreview(element: HTMLElement, markViewed: () => void) {
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting && entry.intersectionRatio >= VIEW_THRESHOLD) markViewed();
    },
    { threshold: VIEW_THRESHOLD },
  );
  observer.observe(element);
  return () => observer.disconnect();
}
export function useAuditComparison(slug: string) {
  const [after, setAfter] = useState(false);
  const [active, setActive] = useState<number>();
  const [info, setInfo] = useState(false);
  const start = useRef<React.Touch | null>(null);
  const visual = useRef<HTMLDivElement>(null);
  const viewed = useRef(false);
  const markViewed = useCallback(() => {
    if (!viewed.current) {
      viewed.current = true;
      trackNiche("audit_example_viewed", slug);
    }
  }, [slug]);
  useEffect(() => {
    if (!visual.current || !window.IntersectionObserver) return;
    return observePreview(visual.current, markViewed);
  }, [markViewed]);
  function compare(next: boolean) {
    markViewed();
    setAfter(next);
  }
  function begin(e: TouchEvent) {
    start.current = e.touches.length === 1 ? e.touches[0] : null;
  }
  function end(e: TouchEvent) {
    const from = start.current;
    start.current = null;
    if (!from) return;
    const dx = e.changedTouches[0].clientX - from.clientX;
    if (Math.abs(dx) > Math.max(MIN_SWIPE_PX, Math.abs(e.changedTouches[0].clientY - from.clientY)))
      compare(dx < 0);
  }
  function highlight(id: number) {
    setActive(id);
    const item = document.getElementById("issue-" + id);
    item?.focus({ preventScroll: true });
    item?.scrollIntoView({ block: "center", behavior: scrollBehavior() });
  }
  return { visual, after, compare, begin, end, highlight, active, info, setInfo };
}
