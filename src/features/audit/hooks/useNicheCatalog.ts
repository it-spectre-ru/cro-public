import { useEffect, useState } from "react";
import type { Locale } from "@/i18n";
import type { Niche } from "../nicheSchema";

export function useNicheCatalog(locale: Locale) {
  const [result, setResult] = useState<{ locale: Locale; data: Niche[] | null }>();
  useEffect(() => {
    const controller = new AbortController();
    const path = `${import.meta.env.BASE_URL}data/niche-audits-v2${locale === "en" ? ".en" : ""}.json`;
    async function load() {
      try {
        const [response, { catalogSchema }] = await Promise.all([
          fetch(path, { signal: controller.signal }),
          import("../nicheSchema"),
        ]);
        if (!response.ok) throw Error("Catalog unavailable");
        const { niches } = catalogSchema.parse(await response.json());
        if (!controller.signal.aborted) setResult({ locale, data: niches });
      } catch {
        if (!controller.signal.aborted) setResult({ locale, data: null });
      }
    }
    void load();
    return () => controller.abort();
  }, [locale]);
  return result?.locale === locale ? result.data : undefined;
}
