import { useEffect, useRef, useState, type RefObject } from "react";
import { scrollBehavior, trackNiche } from "./niche";

function watchField(
  field: RefObject<HTMLInputElement | null>,
  setSticky: (value: boolean) => void,
) {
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
}

export function useStickyAudit(slug: string, changeUrl: (value: string) => void) {
  const field = useRef<HTMLInputElement>(null);
  const [sticky, setSticky] = useState(false);
  useEffect(() => {
    return watchField(field, setSticky);
  }, [slug]);
  function focus() {
    trackNiche("cta_audit_clicked", slug);
    field.current?.focus({ preventScroll: true });
    field.current?.scrollIntoView({ block: "center", behavior: scrollBehavior() });
  }
  function clear() {
    changeUrl("");
    field.current?.focus();
  }
  return { sticky, field, focus, clear };
}
