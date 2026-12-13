import convertlyLogo from "@/assets/convertly.svg?inline";
import { APP_NAME } from "@/constants";
import type { PredictResponse, ProReport } from "@/lib/predict-types";
import {
  actionForms,
  displayPercent,
  escapeHtml,
  hostOf,
  parseRate,
  presentedZone,
  readerText,
  verdictText,
  type LossCalculationBase,
} from "./utils";

export function buildAuditReportView(body: PredictResponse["public_report"], inputUrl: string) {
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
  const verdict = verdictText({
    predictedLabel: body.predicted_conversion_rate,
    highLabel: body.range_high,
    medianLabel: body.niche_median,
    weakTitles,
  });
  return {
    categoryLabel,
    zones,
    verdict: body.noscript_fallback
      ? `Оценка относится к версии страницы без JavaScript. ${verdict}`
      : verdict,
    lossBase,
    host: hostOf(inputUrl),
    predictedDisplay: displayPercent(body.predicted_conversion_rate),
    band: body.band,
    rangeLowDisplay: displayPercent(body.range_low),
    rangeHighDisplay: displayPercent(body.range_high),
    nicheMedianDisplay: body.niche_median !== "—" ? displayPercent(body.niche_median) : null,
  };
}

export function buildProReportView(pro: ProReport | null) {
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
}

export function buildProPlanHtml(
  viewModel: NonNullable<ReturnType<typeof buildAuditReportView>>,
  proView: NonNullable<ReturnType<typeof buildProReportView>>,
  inputUrl: string,
): string {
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
  return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(APP_NAME)} — Pro-аудит конверсии — ${escapeHtml(viewModel.host)}</title>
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
  <img src="${escapeHtml(convertlyLogo)}" alt="${escapeHtml(APP_NAME)}" width="162" height="38" />
  <h1>Pro-аудит конверсии — ${escapeHtml(viewModel.host)}</h1>
  <div class="meta">URL: ${escapeHtml(inputUrl)} · Категория: ${escapeHtml(viewModel.categoryLabel)}</div>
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
}
