import { useTranslation } from "react-i18next";
import { resolveLocale } from "@/i18n";
import { Finding, Preview, PreviewHeader, Screenshot, Summary } from "./styles";

export function AuditPreview() {
  const { t, i18n } = useTranslation("audit");
  const locale = resolveLocale(i18n.language);

  return (
    <Preview aria-labelledby="audit-preview-title">
      <PreviewHeader>
        <h2 id="audit-preview-title">{t("preview.title")}</h2>
        <p>{t("preview.source")}</p>
      </PreviewHeader>
      <Screenshot>
        <img
          src={`${import.meta.env.BASE_URL}audit-example-${locale}.png`}
          width={716}
          height={397}
          alt={t("preview.imageAlt")}
          loading="lazy"
          decoding="async"
        />
        <Finding>{t("preview.finding")}</Finding>
      </Screenshot>
      <Summary>
        <dt>{t("preview.fixLabel")}</dt>
        <dd>
          <q>{t("preview.fix")}</q>
        </dd>
        <dt>{t("preview.effectLabel")}</dt>
        <dd>{t("preview.effect")}</dd>
      </Summary>
    </Preview>
  );
}
