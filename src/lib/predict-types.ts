import type { Locale } from "../i18n/constants.ts";

export type StepIndex = 1 | 2 | 3;
export type RateBand = "low" | "medium" | "high";
export type ZoneStatus = "good" | "risk" | "bad" | "neutral";
export type ZoneId = "hero" | "trust" | "cta" | "tech";

export type ZoneCheck = {
  id: ZoneId;
  title: string;
  status: ZoneStatus;
  label: string;
  diagnosis: string;
};

export type PublicReport = {
  locale?: Locale;
  category_label: string;
  predicted_conversion_rate: string;
  range_low: string;
  range_high: string;
  niche_median: string;
  versus_market: string;
  band: RateBand;
  summary: string;
  zones: ZoneCheck[];
  paywall_hook: string;
  preview_image?: string | null;
  noscript_fallback?: boolean;
};

export type GatedFix = {
  change: string;
  pattern: string;
  expected_lift: string;
  do_not: string;
};

export type GatedReport = {
  fixes: GatedFix[];
  antipatterns: string[];
  revenue_note: string;
};

export type ProAction = {
  title: string;
  action: string;
  expected_lift: string;
};

export type ProReport = {
  unlocked_potential_cr: string;
  action_items: ProAction[];
  anti_patterns: string[];
  ready_copy_formulas: string[];
};

export type AuditStatus = {
  audit_id: string;
  target_url: string;
  is_paid: boolean;
  free_report: PublicReport;
  pro_report: ProReport | null;
  download_url: string | null;
};

export type PredictError = {
  code: string;
  message: string;
};

export type PredictResponse = {
  input_url: string;
  report_id: string | null;
  public_report: PublicReport | null;
  download_url?: string | null;
  error: PredictError | null;
};

export type PredictEvent =
  | { type: "step"; step: StepIndex; message: string }
  | { type: "result"; payload: PredictResponse };
