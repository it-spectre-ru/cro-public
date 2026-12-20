import { useEffect, useState } from "react";
import type { Locale } from "@/i18n";
import type { Niche } from "@/lib/niches/schema";

type CatalogResult = { locale: Locale; data: Niche[] | null };

function loadCatalog(locale: Locale, setResult: (result: CatalogResult) => void) {
  const controller = new AbortController();
  const path = `${import.meta.env.BASE_URL}data/niche-audits-v2${locale === "en" ? ".en" : ""}.json`;
  async function load() {
    try {
      const [response, { catalogSchema }] = await Promise.all([
        fetch(path, { signal: controller.signal }),
        import("@/lib/niches/schema"),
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
}
export function useNicheCatalog(locale: Locale) {
  const [result, setResult] = useState<CatalogResult>();
  useEffect(() => loadCatalog(locale, setResult), [locale]);
  return result?.locale === locale ? result.data : undefined;
}
