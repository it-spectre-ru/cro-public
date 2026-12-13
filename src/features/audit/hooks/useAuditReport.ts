import { useMemo, useState } from "react";
import { APP_NAME } from "@/constants";
import type { PredictResponse, ProReport } from "@/lib/predict-types";
import { buildAuditReportView, buildProPlanHtml, buildProReportView } from "../report";
import { computeLossView, formatInt } from "../utils";

export function useAuditReport(report: PredictResponse, pro: ProReport | null) {
  const [visitsRaw, setVisitsRaw] = useState("10000");
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const body = report.public_report;

  const inputUrl = report.input_url;
  const viewModel = useMemo(() => buildAuditReportView(body, inputUrl), [body, inputUrl]);
  const proView = useMemo(() => buildProReportView(pro), [pro]);

  const loss = useMemo(
    () =>
      viewModel
        ? computeLossView(viewModel.lossBase, visitsRaw)
        : { amount: "", detail: "", count: null, unit: null },
    [viewModel, visitsRaw],
  );

  function handleDownloadProPlan() {
    if (!viewModel || !proView) return;

    const html = buildProPlanHtml(viewModel, proView, inputUrl);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = blobUrl;
    const safeHost = viewModel.host.replace(/[^a-z0-9.-]+/gi, "_");
    link.download = `${APP_NAME.toLowerCase()}-pro-audit-${safeHost}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
  }

  const image = body?.preview_image;
  const previewImage = image && failedImageUrl !== image ? image : null;
  const numericVisits = Number(visitsRaw) || 0;
  const sliderValue = Math.min(100000, Math.max(1000, numericVisits || 10000));
  const offerCount =
    loss.count !== null && loss.unit ? ` и вернуть ~${formatInt(loss.count)} ${loss.unit}` : "";

  function hidePreviewImage() {
    setFailedImageUrl(image ?? null);
  }

  function updateVisits(value: string) {
    setVisitsRaw(value.replace(/\D/g, "").slice(0, 8));
  }

  function printProPlan() {
    window.print();
  }

  return {
    viewModel,
    proView,
    loss,
    previewImage,
    hidePreviewImage,
    visitsRaw,
    numericVisits,
    sliderValue,
    updateVisits,
    offerLabel: `Забрать Pro-план${offerCount} за $19`,
    handleDownloadProPlan,
    printProPlan,
  };
}
