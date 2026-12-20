import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { SiteHeader } from "@/components/SiteHeader";
import { Panel } from "@/ui";

export const Route = createFileRoute("/methodology")({ component: Methodology });

function Methodology() {
  const { t, i18n } = useTranslation("audit");
  const niche = Route.useSearch({ select: (search) => search.niche });
  const home = `${import.meta.env.BASE_URL}?lang=${i18n.language}${niche ? "&niche=" + encodeURIComponent(niche) : ""}`;
  return (
    <main className="mx-auto max-w-[1216px] px-4 sm:px-8 lg:px-12">
      <SiteHeader home={home} />
      <div className="mx-auto max-w-xl py-6">
        <a className="inline-flex items-center min-h-11 mb-3 underline" href={home}>
          ← {t("returnAudit")}
        </a>
        <Panel>
          <h1 className="text-xl font-bold">{t("preview.method")}</h1>
          <p className="mt-4">{t("preview.disclosure")}</p>
          <p className="mt-4">{t("preview.definition")}</p>
        </Panel>
      </div>
    </main>
  );
}
