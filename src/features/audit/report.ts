import { getLocaleInstance, resolveLocale, type Locale } from "@/i18n";
import { ZONE_TITLE_KEYS } from "@/i18n/report-keys";
import convertlyLogo from "@/assets/convertly.svg?inline";
import { APP_NAME } from "@/constants";
import type { PredictResponse, ProReport } from "@/lib/predict-types";
import { escapeHtml, hostOf, presentedZone, readerText } from "./utils";

export function buildAuditReportView(
  body: PredictResponse["public_report"],
  inputUrl: string,
  locale: Locale,
) {
  if (!body) return null;
  const t = getLocaleInstance(locale).getFixedT(locale, "report");
  const contentLocale = resolveLocale(body.locale);
  const contentT = getLocaleInstance(contentLocale).getFixedT(contentLocale, "report");
  const categoryLabel = readerText(body.category_label, contentLocale);
  const zones = body.zones.map((zone) => ({
    id: zone.id,
    title: t(ZONE_TITLE_KEYS[zone.id]),
    view: presentedZone(zone, contentLocale, contentT),
  }));
  const verdict = body.summary;
  return {
    categoryLabel,
    contentLocale,
    zones,
    verdict: body.noscript_fallback ? `${t("noScript")} ${verdict}` : verdict,

    host: hostOf(inputUrl),
    score: body.readiness_score == null ? "—" : body.readiness_score + " / 100",
    band: body.band,
  };
}

export function buildProReportView(pro: ProReport | null, contentLocale: Locale, _locale: Locale) {
  if (!pro) return null;
  return {
    extended: pro.extended,

    actionItems: pro.action_items.map((item) => ({
      priority: item.priority,
      key: item.title,
      title: item.title,
      action: item.action,
      expectedLift: item.expected_lift ? readerText(item.expected_lift, contentLocale) : null,
    })),
    antiPatterns: pro.anti_patterns.map((item) => ({
      key: item,
      text: readerText(item, contentLocale),
    })),
    readyCopyFormulas: pro.ready_copy_formulas.map((item) => ({
      key: item,
      text: readerText(item, contentLocale),
    })),
  };
}

export function buildProPlanHtml(
  viewModel: NonNullable<ReturnType<typeof buildAuditReportView>>,
  proView: NonNullable<ReturnType<typeof buildProReportView>>,
  inputUrl: string,
  locale: Locale,
  extendedHtml = "",
): string {
  const t = getLocaleInstance(locale).getFixedT(locale, "report");
  const zonesHtml = viewModel.zones
    .map(
      ({ title, view }) =>
        `<div class="card"><h3>${escapeHtml(title)} — <span lang="${viewModel.contentLocale}">${escapeHtml(view.label)}</span></h3><p lang="${viewModel.contentLocale}">${escapeHtml(view.diagnosis)}</p></div>`,
    )
    .join("");
  const actionsHtml = proView.actionItems
    .map(
      (item, idx) =>
        `<div class="card"><h3 lang="${viewModel.contentLocale}">${idx + 1}. ${escapeHtml(item.title)}</h3><p lang="${viewModel.contentLocale}">${escapeHtml(item.action)}</p>${
          item.expectedLift ? `<p class="lift">${escapeHtml(item.expectedLift)}</p>` : ""
        }</div>`,
    )
    .join("");
  const antiHtml = proView.antiPatterns
    .map((item) => `<li lang="${viewModel.contentLocale}">${escapeHtml(item.text)}</li>`)
    .join("");
  const formulasHtml = proView.readyCopyFormulas
    .map((item) => `<li lang="${viewModel.contentLocale}">${escapeHtml(item.text)}</li>`)
    .join("");
  return reportDocument(
    locale,
    t("exportTitle") + " — " + viewModel.host,
    `  <div class="meta">URL: ${escapeHtml(inputUrl)} · ${escapeHtml(t("exportCategory"))}: <span lang="${viewModel.contentLocale}">${escapeHtml(viewModel.categoryLabel)}</span></div>
  <div class="kpi">
    <strong>Traffic Readiness Score</strong> ${viewModel.score}
  </div>
  ${proView.extended?.brief ? extendedHtml : `<p>${escapeHtml(viewModel.verdict)}</p>`}
  <h2>${escapeHtml(t("exportDiagnosis"))}</h2>
  ${zonesHtml}
  ${
    proView.extended?.brief
      ? ""
      : `<h2>${escapeHtml(t("exportPlan"))}</h2>
  ${extendedHtml || actionsHtml}`
  }
  ${antiHtml ? `<h2>${escapeHtml(t("antiPatterns"))}</h2><ul>${antiHtml}</ul>` : ""}
  ${formulasHtml ? `<h2>${escapeHtml(t("copyFormulas"))}</h2><ul>${formulasHtml}</ul>` : ""}
`,
  );
}

export function reportDocument(locale: Locale, title: string, content: string) {
  return `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(APP_NAME)} — ${escapeHtml(title)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #18181b; max-width: 780px; margin: 32px auto; padding: 0 20px; line-height: 1.55; }
  h1 { font-size: 24px; margin-bottom: 4px; }
  h2 { font-size: 18px; margin-top: 28px; border-bottom: 1px solid #e4e4e7; padding-bottom: 6px; }
  h3 { font-size: 15px; margin: 0 0 6px; }
  .meta { overflow-wrap:anywhere; color: #52525b; font-size: 14px; margin-bottom: 20px; }
  .kpi { background: #f4f4f5; border-radius: 10px; padding: 14px 18px; margin: 16px 0; }
  .card { border: 1px solid #e4e4e7; border-radius: 10px; padding: 14px 16px; margin-bottom: 12px; }
  .lift { color: #0f766e; font-weight: 600; margin-top: 6px; }
  ul { padding-left: 20px; }
  li { margin-bottom: 8px; }
  .sample-actions {display:flex;gap:20px;flex-wrap:wrap;margin:16px 0} a {color:#11685f} h2,h3,h4 {break-after:avoid} .card {break-inside:avoid} @media print { .sample-actions {display:none} body { margin: 0; } }
</style>
</head>
<body>
  <img src="${escapeHtml(convertlyLogo)}" alt="${escapeHtml(APP_NAME)}" width="162" height="38" />
  <h1>${escapeHtml(title)}</h1>
  ${content}
</body>
</html>`;
}
