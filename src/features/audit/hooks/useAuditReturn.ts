import { useEffect, useState } from "react";
import { RETURN_SCROLL_TIMEOUT_MS } from "./constants";
import { scrollBehavior } from "./niche";

function watchReturn(complete: () => void) {
  function checkPosition() {
    if (window.scrollY <= 0) complete();
  }
  window.addEventListener("scroll", checkPosition, { passive: true });
  const timeout = window.setTimeout(complete, RETURN_SCROLL_TIMEOUT_MS);
  checkPosition();
  return () => {
    window.removeEventListener("scroll", checkPosition);
    window.clearTimeout(timeout);
  };
}

export function useAuditReturn() {
  const [returning, setReturning] = useState(false);
  useEffect(() => {
    if (returning) return watchReturn(() => setReturning(false));
  }, [returning]);

  function returnToTop() {
    const behavior = scrollBehavior();
    setReturning(behavior === "smooth" && window.scrollY > 0);
    window.scrollTo({ top: 0, behavior });
  }
  return { returning, returnToTop };
}
