import { useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useRef, type KeyboardEvent } from "react";
import { nicheSlugs } from "../nicheSlugs";
import type { Niche } from "../nicheSchema";

export function trackNiche(
  event: "niche_selected" | "audit_example_viewed" | "cta_audit_clicked",
  slug: string,
  source?: "manual" | "utm",
) {
  const host = window as Window & { dataLayer?: unknown[] };
  (host.dataLayer ??= []).push({
    event,
    niche_slug: slug,
    ...(source ? { source } : {}),
    ...(event === "cta_audit_clicked" ? { utm_content: slug + "_niche_example" } : {}),
  });
}
export function useNicheAttribution() {
  const query = useSearch({ from: "/", select: (s) => s.niche });
  const slug = nicheSlugs.find((value) => value === query);
  const initial = useRef(slug);
  useEffect(() => {
    if (initial.current) trackNiche("niche_selected", initial.current, "utm");
    initial.current = undefined;
  }, []);
  return slug;
}

export function useNicheSelection(items: Niche[]) {
  const navigate = useNavigate({ from: "/" });
  const query = useSearch({ from: "/", select: (s) => s.niche });
  const selected = items.find((n) => n.slug === query) ?? items[0];

  const grid = useRef<HTMLDivElement>(null);
  function select(slug: string) {
    if (query === slug) return;
    trackNiche("niche_selected", slug, "manual");
    void navigate({
      to: "/",
      search: (prev) => ({ ...prev, niche: slug }),
      hash: true,
      resetScroll: false,
    });
  }
  function move(event: KeyboardEvent<HTMLButtonElement>, i: number) {
    const offsets: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowDown: 2,
      ArrowUp: -2,
      Home: -i,
      End: items.length - 1 - i,
    };
    if (!Object.hasOwn(offsets, event.key)) return;
    event.preventDefault();
    const index = (i + offsets[event.key] + items.length) % items.length;
    grid.current?.querySelectorAll("button")[index].focus();
  }
  function change() {
    grid.current
      ?.querySelector<HTMLButtonElement>("[aria-selected=true]")
      ?.focus({ preventScroll: true });
    grid.current?.scrollIntoView({ block: "center", behavior: scrollBehavior() });
  }
  return { grid, selected, select, move, change };
}
export function scrollBehavior() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}
