import { resolveLocale } from "@/i18n";
import type { ReportOffer } from "@/lib/predict-types";
import { useTranslation } from "react-i18next";
import { Comparison, Example } from "./styles";

export function ReportComparison({ offer }: { offer: ReportOffer }) {
  const { t, i18n } = useTranslation("audit", { keyPrefix: "comparison" });

  return (
    <Comparison aria-labelledby="report-comparison">
      <h2 id="report-comparison">{t("title")}</h2>
      <dl>
        <dt>
          {t("basic")} <span>{t("free")}</span>
        </dt>
        <dd>{t("diagnosis")}</dd>
        <dt>
          {t("pro")}
          <span>
            {offer.free
              ? t("freeNow")
              : offer.price
                ? t("price", { price: offer.price })
                : t("unavailable")}
          </span>
        </dt>
        <dd>
          {t("plan")}
          {offer.free && <small>{t("later", { price: offer.price })}</small>}
        </dd>
      </dl>
      <Example
        href={`${import.meta.env.BASE_URL}example-report?lang=${resolveLocale(i18n.language)}`}
      >
        <span>{t("example")}</span>
        <strong>{t("open")} →</strong>
      </Example>
    </Comparison>
  );
}
