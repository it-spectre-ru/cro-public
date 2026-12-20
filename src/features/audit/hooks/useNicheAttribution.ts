import { useSearch } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { nicheSlugs } from "@/lib/niches/constants";
import { trackNiche } from "./niche";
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
