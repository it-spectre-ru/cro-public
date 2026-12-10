import type { GatedReport, ProReport, PublicReport } from "../lib/predict-types.ts";

export function toProReport(publicReport: PublicReport, gated: GatedReport): ProReport {
  const formulas = gated.fixes
    .map((fix) => fix.pattern.trim())
    .filter((line) => line.length > 0)
    .slice(0, 4);
  const bans = [
    ...gated.antipatterns,
    ...gated.fixes.map((fix) => fix.do_not.trim()).filter((line) => line.length > 0).map((line) => `Не делать: ${line}`),
  ].slice(0, 6);
  return {
    unlocked_potential_cr: publicReport.range_high,
    action_items: gated.fixes.slice(0, 3).map((fix) => ({
      title: fix.change,
      action: fix.pattern || fix.change,
      expected_lift: fix.expected_lift,
    })),
    anti_patterns: bans,
    ready_copy_formulas: formulas,
  };
}
