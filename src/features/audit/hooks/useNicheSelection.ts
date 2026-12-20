import { trackNiche, scrollBehavior } from "./niche";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useRef, type KeyboardEvent } from "react";
import { featuredNicheSlugs } from "@/lib/niches/constants";
import type { Niche } from "@/lib/niches/schema";

export function useNicheSelection(items: Niche[]) {
  const navigate = useNavigate({ from: "/" });
  const query = useSearch({ from: "/", select: (s) => s.niche });
  const choices = featuredNicheSlugs.map((slug) => {
    const niche = items.find((item) => item.slug === slug)!;
    return {
      ...niche,
      label: niche.name === "Media & Entertainment" ? "Media" : niche.name,
    };
  });
  const selected = items.find((n) => n.slug === query) ?? choices[0];
  if (!choices.some((item) => item.slug === selected.slug))
    choices.push({ ...selected, label: selected.name });

  const grid = useRef<HTMLDivElement>(null);
  function select(slug: string) {
    if (query === slug) return;
    trackNiche("niche_selected", slug, "manual");
    void navigate({
      to: "/",
      search: (prev) => ({ ...prev, niche: slug }),
      replace: true,
      resetScroll: false,
    });
  }
  function move(event: KeyboardEvent<HTMLButtonElement>, i: number) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    if (window.matchMedia("(min-width: 900px)").matches) return;
    event.preventDefault();
    const offset = event.key === "ArrowDown" ? 2 : -2;
    grid.current
      ?.querySelectorAll("button")
      [(i + offset + choices.length) % choices.length]?.focus();
  }
  function change() {
    grid.current
      ?.querySelector<HTMLButtonElement>("[aria-selected=true]")
      ?.focus({ preventScroll: true });
    grid.current?.scrollIntoView({ block: "center", behavior: scrollBehavior() });
  }
  return { grid, choices, selected, select, move, change };
}
