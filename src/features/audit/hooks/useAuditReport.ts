import { useTranslation } from "react-i18next";
import { resolveLocale } from "@/i18n";
import { useMemo, useState, type MouseEvent } from "react";
import type { PredictResponse, ProReport } from "@/lib/predict-types";
import { trackAction } from "./useAuditMetrics";
import { buildAuditReportView, buildProReportView } from "../report";

function usePdfDownload(url: string | null, traceId?: string) {
  const { t } = useTranslation("report");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<
    "downloadFailed" | "downloadExpired" | "downloadLocked" | null
  >(null);

  async function downloadPdf(event: MouseEvent<HTMLAnchorElement>) {
    if (url && !pending) trackAction("pdf_requested", traceId);
    if (!url || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (pending) return;
    setError(null);
    setPending(true);
    try {
      const response = await fetch(url, { cache: "no-store" });
      if (
        !response.ok ||
        response.headers.get("content-type")?.split(";")[0] !== "application/pdf"
      ) {
        setError(
          response.status === 404
            ? "downloadExpired"
            : response.status === 403
              ? "downloadLocked"
              : "downloadFailed",
        );
        return;
      }
      const blob = await response.blob();
      if ((await blob.slice(0, 5).text()) !== "%PDF-") {
        setError("downloadFailed");
        return;
      }
      const link = document.createElement("a");
      link.download =
        response.headers.get("content-disposition")?.match(/filename="([^"]+\.pdf)"/i)?.[1] ??
        "convertly.pdf";
      link.href = URL.createObjectURL(blob);
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    } catch {
      setError("downloadFailed");
    } finally {
      setPending(false);
    }
  }

  return { downloadPdf, pending, error: error ? t(error) : null };
}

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
