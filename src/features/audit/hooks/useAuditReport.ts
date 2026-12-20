import { useTranslation } from "react-i18next";
import { resolveLocale } from "@/i18n";
import { useMemo, useState } from "react";
import type { PredictResponse, ProReport } from "@/lib/predict-types";
import { usePdfDownload } from "./usePdfDownload";
import { buildAuditReportView, buildProReportView } from "../report";

export function useAuditReport(report: PredictResponse, pro: ProReport | null) {
  const { t, i18n } = useTranslation("report");
  const locale = resolveLocale(i18n.language);

  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const body = report.public_report;

  const inputUrl = report.input_url;
  const viewModel = useMemo(
    () => buildAuditReportView(body, inputUrl, locale),
    [body, inputUrl, locale],
  );
  const contentLocale = resolveLocale(body?.locale);
  const proView = useMemo(
    () => buildProReportView(pro, contentLocale, locale),
    [pro, contentLocale, locale],
  );

  const downloadUrl = report.download_url ? `${report.download_url}&lang=${locale}` : null;

  const pdf = usePdfDownload(downloadUrl, report.trace_id);
  const image = body?.preview_image;
  const previewImage = image && failedImageUrl !== image ? image : null;
  const offerLabel = t("offer");
  function hidePreviewImage() {
    setFailedImageUrl(image ?? null);
  }

  function printProPlan() {
    window.print();
  }

  return {
    viewModel,
    proView,

    previewImage,
    hidePreviewImage,
    offerLabel,
    locale,
    pdf,
    downloadUrl,
    printProPlan,
  };
}
