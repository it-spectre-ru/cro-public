import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Panel } from "@/ui";

export const Route = createFileRoute("/methodology")({ component: Methodology });

function Methodology() {
  const { t } = useTranslation("audit");
  return (
    <main className="mx-auto max-w-xl p-5">
      <Panel>
        <h1 className="text-xl font-bold">{t("preview.method")}</h1>
        <p className="mt-4">{t("preview.disclosure")}</p>
        <p className="mt-4">{t("preview.definition")}</p>
      </Panel>
    </main>
  );
}
