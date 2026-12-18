import { getLocaleInstance, resolveLocale } from "../../i18n/index.ts";
import type { GatedReport, ProReport, PublicReport } from "../../lib/predict-types.ts";

export function toProReport(publicReport: PublicReport, gated: GatedReport): ProReport {
  const locale = resolveLocale(publicReport.locale);
  const t = getLocaleInstance(locale).getFixedT(locale, "report");
  const formulas = gated.fixes
    .map((fix) => fix.pattern.trim())
    .filter((line) => line.length > 0)
    .slice(0, 4);
  const bans = [
    ...gated.antipatterns,
    ...gated.fixes.map((fix) => fix.do_not.trim()).filter((line) => line.length > 0).map((action) => t("doNot", { action })),
  ].slice(0, 6);
  return {
    extended: gated.extended,
    unlocked_potential_cr: publicReport.range_high,
    action_items: gated.fixes.slice(0, 3).map((fix) => ({
      priority: fix.priority,
      title: fix.change,
      action: fix.pattern || fix.change,
      expected_lift: fix.expected_lift,
    })),
    anti_patterns: bans,
    ready_copy_formulas: gated.extended ? [] : formulas,
  };
}
