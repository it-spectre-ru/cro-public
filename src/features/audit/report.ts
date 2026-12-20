import latin from "@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2?inline";
import cyrillic from "@fontsource-variable/manrope/files/manrope-cyrillic-wght-normal.woff2?inline";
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
    <strong>${escapeHtml(t("readiness"))}</strong> ${viewModel.score}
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
  @font-face {font-family:Manrope;font-weight:200 800;src:url("${latin}") format("woff2");font-display:swap;}
  @font-face {font-family:Manrope;font-weight:200 800;src:url("${cyrillic}") format("woff2");unicode-range:U+0400-052F;font-display:swap;}
  * {box-sizing:border-box;}
  body {font:400 16px/1.625 Manrope,system-ui,sans-serif;color:#171b26;background:#f8f9fc;max-width:1000px;margin:32px auto;padding:0 20px;overflow-wrap:anywhere;}
  h1 {font-size:clamp(28px,4vw,36px);line-height:1.22;letter-spacing:-.035em;margin:40px 0 12px;}
  h2 {font-size:24px;line-height:32px;letter-spacing:-.025em;margin:40px 0 16px;}
  h3 {font-size:18px;margin:0 0 8px;}
  .meta,.kpi {color:#525d70;margin-bottom:24px;max-width:680px;}
  .kpi,.card,.audit-detail {background:white;border-radius:16px;padding:clamp(16px,3vw,32px);margin-bottom:20px;box-shadow:0 8px 32px #171b260c;}
  .lift {color:#196454;font-weight:600;margin-top:8px;}
  p {max-width:680px;}
  li {margin-bottom:8px;}
  .sample-actions {display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:24px 0 32px;}
  a {color:#294edb;}
  .sample-actions a {display:inline-flex;align-items:center;min-height:48px;justify-content:center;text-decoration:none;font-size:15px;font-weight:700;}
  .sample-actions a:first-child {margin-right:auto;}
  .sample-actions a[download] {border-radius:14px;padding:10px 16px;background:#eef3ff;}
  .sample-actions a:nth-child(2) {color:white;background:#294edb;}
  .sample-actions a:hover {text-decoration:underline;}
  @media(max-width:600px){.sample-actions a:first-child{width:100%;justify-content:start;}.sample-actions a[download]{flex:1;padding-inline:6px;font-size:14px;}}
  h2,h3,h4 {break-after:avoid;} .card {break-inside:avoid;}
  @media print { .sample-actions {display:none;} body {margin:0;padding:0;background:white;} .kpi,.card,.audit-detail{box-shadow:none;padding:0;} }
</style>
</head>
<body>
  <img src="${escapeHtml(convertlyLogo)}" alt="${escapeHtml(APP_NAME)}" width="162" height="38" />
  <h1>${escapeHtml(title)}</h1>
  ${content}
</body>
</html>`;
}
