import { useCallback, useEffect, useRef, useState, type TouchEvent } from "react";
import { scrollBehavior, trackNiche } from "./useNicheSelection";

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
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.3) markViewed();
      },
      { threshold: 0.3 },
    );
    observer.observe(visual.current);
    return () => observer.disconnect();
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
    if (Math.abs(dx) > Math.max(32, Math.abs(e.changedTouches[0].clientY - from.clientY)))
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

export function useImageStatus() {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  return { status, loaded: () => setStatus("ready"), failed: () => setStatus("error") };
}

export function useStickyAudit(slug: string) {
  const field = useRef<HTMLInputElement>(null);
  const [sticky, setSticky] = useState(false);
  useEffect(() => {
    function update() {
      const box = field.current?.getBoundingClientRect();
      setSticky(Boolean(box && window.scrollY >= innerHeight && box.top > innerHeight));
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [slug]);
  function focus() {
    trackNiche("cta_audit_clicked", slug);
    field.current?.focus({ preventScroll: true });
    field.current?.scrollIntoView({ block: "center", behavior: scrollBehavior() });
  }
  return { sticky, field, focus };
}
