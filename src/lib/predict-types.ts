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
  readiness_score?: number;
  band: RateBand;
  summary: string;
  zones: ZoneCheck[];
  paywall_hook: string;
  preview_image?: string | null;
  noscript_fallback?: boolean;
  capture_status?: "both" | "desktop" | "mobile" | "unavailable";
};

export type PreAudit = {
  url: string;
  title: string;
  language: string;
  score: number;
  fields: number;
  checks: Record<"offer" | "trust" | "cta" | "mobile" | "tracking", boolean | null>;
  tracking_status: { name: string; found: boolean }[];
  current: { headline: string; subtitle: string; cta: string };
};

export type Screen = {
  observationData?: import("../server/scraping/signals.ts").Observation;
  fold?: { cta: string; above: boolean; proof: boolean; top: number | null };
  device: "desktop" | "mobile";
  width: number;
  height: number;
  jpeg: string;
  lcpMs: number | null;
  cls: number | null;
  regions: {
    text: string;
    element?: string;
    x: number;
    y: number;
    width: number;
    height: number;
  }[];
};

export type Priority = {
  evidence: string;
  impact: "high" | "medium" | "low";
  effort: "high" | "medium" | "low";
  owner: string;
  outcome?: string;
  check: string;
};

export type Brief = {
  goal: string;
  finding: string;
  metric: string;
  segment?: import("./benchmarks.ts").Segment;
  blocks: { title: string; evidence: string; friction: string; example: string }[];
};

export type ExtendedAudit = {
  preAudit?: PreAudit;
  snapshot?: import("../server/reports/snapshot.ts").AuditSnapshot;
  assessment?: import("../server/reports/assessment.ts").Assessment;
  copy?: Omit<import("../server/reports/report-copy.ts").ReportCopy, "variants">;
  brief?: Brief;
  variants: { evidence: string; headline: string; subtitle?: string; cta: string }[];
  screens: (Screen & { observation: string; focus: number })[];
  comparison: string;
};

export type GatedFix = {
  priority?: Priority;
  change: string;
  pattern: string;
  expected_lift: string;
  do_not: string;
};

export type GatedReport = {
  extended?: ExtendedAudit;
  fixes: GatedFix[];
  antipatterns: string[];
  revenue_note: string;
};

export type ProAction = {
  priority?: Priority;
  title: string;
  action: string;
  expected_lift: string;
};

export type ProReport = {
  extended?: ExtendedAudit;
  readiness_score?: number;
  action_items: ProAction[];
  anti_patterns: string[];
  ready_copy_formulas: string[];
};

export type AuditStatus = {
  trace_id?: string;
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
  trace_id?: string;
  metrics?: {
    html_cache_hit: boolean;
    forecast_cache_hit: boolean;
    fetch_ms: number;
    shared_trace_id?: string;
  };
  input_url: string;
  report_id: string | null;
  public_report: PublicReport | null;
  download_url?: string | null;
  error: PredictError | null;
};

export type PredictEvent =
  { type: "step"; step: StepIndex; message: string } | { type: "result"; payload: PredictResponse };

export type ReportOffer = { free: boolean; price: string | null };

export type ReportDeliveryOptions = {
  email: boolean;
  telegramBot: string | null;
  reminder: boolean;
  publicUrl: string | null;
};
