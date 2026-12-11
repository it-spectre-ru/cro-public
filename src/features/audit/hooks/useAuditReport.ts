import { useCallback, useMemo, useState } from "react";
import type { PredictResponse, ProReport } from "@/lib/predict-types";
import {
  actionForms,
  computeLossView,
  displayPercent,
  escapeHtml,
  formatInt,
  hostOf,
  parseRate,
  presentedZone,
  readerText,
  verdictText,
  type LossCalculationBase,
} from "../utils";

export function useAuditReport(report: PredictResponse, pro: ProReport | null) {
  const [visitsRaw, setVisitsRaw] = useState("10000");
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const body = report.public_report;

  const viewModel = useMemo(() => {
    if (!body) return null;
    const categoryLabel = readerText(body.category_label);
    const categoryText = `${categoryLabel} ${readerText(body.summary)}`;
    const zones = body.zones.map((zone) => ({ zone, view: presentedZone(zone) }));
    const weakTitles = zones
      .filter(({ view }) => view.tone === "low" || view.tone === "mid")
      .map(({ zone }) => zone.title);
    const predicted = parseRate(body.predicted_conversion_rate);
    const high = parseRate(body.range_high);
    const median = body.niche_median === "—" ? null : parseRate(body.niche_median);
    const target = high !== null && predicted !== null && high > predicted ? high : median;
    const targetLabel =
      high !== null && predicted !== null && high > predicted ? body.range_high : body.niche_median;
    const lossBase: LossCalculationBase = {
      forms: actionForms(categoryText),
      predicted,
      target,
      targetLabel,
      ownFormatted: displayPercent(body.predicted_conversion_rate),
      benchFormatted: displayPercent(targetLabel),
    };
    return {
      categoryLabel,
      zones,
      verdict: verdictText({
        predictedLabel: body.predicted_conversion_rate,
        highLabel: body.range_high,
        medianLabel: body.niche_median,
        weakTitles,
      }),
      lossBase,
      host: hostOf(report.input_url),
      predictedDisplay: displayPercent(body.predicted_conversion_rate),
      band: body.band,
      rangeLowDisplay: displayPercent(body.range_low),
      rangeHighDisplay: displayPercent(body.range_high),
      nicheMedianDisplay: body.niche_median !== "—" ? displayPercent(body.niche_median) : null,
    };
  }, [body, report.input_url]);

  const proView = useMemo(() => {
    if (!pro) return null;
    return {
      unlockedPotentialCr: readerText(pro.unlocked_potential_cr),
      actionItems: pro.action_items.map((item) => ({
        key: item.title,
        title: readerText(item.title),
        action: readerText(item.action),
        expectedLift: item.expected_lift ? readerText(item.expected_lift) : null,
      })),
      antiPatterns: pro.anti_patterns.map((item) => ({ key: item, text: readerText(item) })),
      readyCopyFormulas: pro.ready_copy_formulas.map((item) => ({
        key: item,
        text: readerText(item),
      })),
    };
  }, [pro]);

  const loss = useMemo(
    () =>
      viewModel
        ? computeLossView(viewModel.lossBase, visitsRaw)
        : { amount: "", detail: "", count: null, unit: null },
    [viewModel, visitsRaw],
  );

  const handleDownloadProPlan = useCallback(() => {
    if (!viewModel || !proView) return;
    const zonesHtml = viewModel.zones
      .map(
        ({ zone, view }) =>
          `<div class="card"><h3>${escapeHtml(zone.title)} — ${escapeHtml(view.label)}</h3><p>${escapeHtml(view.diagnosis)}</p></div>`,
      )
      .join("");
    const actionsHtml = proView.actionItems
      .map(
        (item, idx) =>
          `<div class="card"><h3>${idx + 1}. ${escapeHtml(item.title)}</h3><p>${escapeHtml(item.action)}</p>${
            item.expectedLift ? `<p class="lift">${escapeHtml(item.expectedLift)}</p>` : ""
          }</div>`,
      )
      .join("");
    const antiHtml = proView.antiPatterns
      .map((item) => `<li>${escapeHtml(item.text)}</li>`)
      .join("");
    const formulasHtml = proView.readyCopyFormulas
      .map((item) => `<li>${escapeHtml(item.text)}</li>`)
      .join("");
    const html = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8" />
<title>Pro-аудит конверсии — ${escapeHtml(viewModel.host)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #18181b; max-width: 780px; margin: 32px auto; padding: 0 20px; line-height: 1.55; }
  h1 { font-size: 24px; margin-bottom: 4px; }
  h2 { font-size: 18px; margin-top: 28px; border-bottom: 1px solid #e4e4e7; padding-bottom: 6px; }
  h3 { font-size: 15px; margin: 0 0 6px; }
  .meta { color: #52525b; font-size: 14px; margin-bottom: 20px; }
  .kpi { background: #f4f4f5; border-radius: 10px; padding: 14px 18px; margin: 16px 0; }
  .card { border: 1px solid #e4e4e7; border-radius: 10px; padding: 14px 16px; margin-bottom: 12px; }
  .lift { color: #0f766e; font-weight: 600; margin-top: 6px; }
  ul { padding-left: 20px; }
  li { margin-bottom: 8px; }
  @media print { body { margin: 0; } }
</style>
</head>
<body>
  <h1>Pro-аудит конверсии: ${escapeHtml(viewModel.host)}</h1>
  <div class="meta">URL: ${escapeHtml(report.input_url)} · Категория: ${escapeHtml(viewModel.categoryLabel)}</div>
  <div class="kpi">
    <strong>Текущая оценка CR:</strong> ${escapeHtml(viewModel.predictedDisplay)} &nbsp;|&nbsp;
    <strong>Потенциал роста:</strong> до ${escapeHtml(proView.unlockedPotentialCr)}
    ${viewModel.nicheMedianDisplay ? `&nbsp;|&nbsp; <strong>Норма ниши:</strong> ${escapeHtml(viewModel.nicheMedianDisplay)}` : ""}
  </div>
  <p>${escapeHtml(viewModel.verdict)}</p>
  <h2>Экспресс-диагностика по зонам</h2>
  ${zonesHtml}
  <h2>План внедрения (Pro-аудит)</h2>
  ${actionsHtml}
  ${antiHtml ? `<h2>Анти-паттерны</h2><ul>${antiHtml}</ul>` : ""}
  ${formulasHtml ? `<h2>Готовые формулировки</h2><ul>${formulasHtml}</ul>` : ""}
</body>
</html>`;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = blobUrl;
    const safeHost = viewModel.host.replace(/[^a-z0-9.-]+/gi, "_");
    link.download = `pro-audit-${safeHost}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
  }, [viewModel, proView, report.input_url]);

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
