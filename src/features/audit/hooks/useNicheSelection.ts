import { useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useRef, type KeyboardEvent } from "react";
import { featuredNicheSlugs, nicheSlugs } from "../nicheSlugs";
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
  const choices = featuredNicheSlugs.map((slug, index) => {
    // The catalog schema guarantees one entry for every supported slug.
    const niche = items.find((item) => item.slug === slug)!;
    return {
      ...niche,
      code: String(index + 1).padStart(2, "0"),
      label: slug === "media-and-entertainment" ? "Media" : niche.name,
    };
  });
  const selected = items.find((n) => n.slug === query) ?? choices[0];
  const activeIndex = choices.findIndex((item) => item.slug === selected.slug);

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
      End: choices.length - 1 - i,
    };
    if (!Object.hasOwn(offsets, event.key)) return;
    event.preventDefault();
    const index = (i + offsets[event.key] + choices.length) % choices.length;
    grid.current?.querySelectorAll("button")[index].focus();
  }
  function change() {
    grid.current
      ?.querySelector<HTMLButtonElement>("[tabindex='0']")
      ?.focus({ preventScroll: true });
    grid.current?.scrollIntoView({ block: "center", behavior: scrollBehavior() });
  }
  return { grid, choices, activeIndex, selected, select, move, change };
}
export function scrollBehavior() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}
