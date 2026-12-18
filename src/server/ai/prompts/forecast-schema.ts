import { benchmarks } from "../../../lib/benchmarks.ts";

const deviceReview = {
  type: "object",
  additionalProperties: false,
  required: ["observation", "focus"],
  properties: { observation: { type: "string" }, focus: { type: "integer" } },
} as const;
const level = { type: "string", enum: ["high", "medium", "low"] } as const;

export const FORECAST_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "internal_reasoning",
    "category_label",
    "niche_median",
    "versus_market",
    "forecast_low",
    "forecast_base",
    "forecast_high",
    "summary",
    "zones",
    "paywall_hook",
    "brief", "variants", "desktop", "mobile", "comparison",
    "fixes",
    "antipatterns",
    "revenue_note",
  ],
  properties: {
    internal_reasoning: {
      type: "array",
      items: { type: "string" },
      description: "Служебный ход расчёта. Не для пользователя.",
    },
    category_label: { type: "string" },
    niche_median: { type: "string" },
    versus_market: { type: "string" },
    forecast_low: { type: "string" },
    forecast_base: { type: "string" },
    forecast_high: { type: "string" },
    summary: { type: "string" },
    zones: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "status", "label", "diagnosis"],
        properties: {
          id: { type: "string", enum: ["hero", "trust", "cta", "tech"] },
          status: { type: "string", enum: ["good", "risk", "bad", "neutral"] },
          label: { type: "string" },
          diagnosis: { type: "string" },
        },
      },
    },
    paywall_hook: { type: "string" },
    desktop: deviceReview,
    mobile: deviceReview,
    comparison: { type: "string" },
    brief: {
      type: "object", additionalProperties: false,
      required: ["goal","finding","metric","segment","blocks"],
      properties: {
        goal: { type: "string" }, finding: { type: "string" }, metric: { type: "string" },
        segment: { type: "string", enum: [...Object.keys(benchmarks), "none"] },
        blocks: { type: "array", items: {
          type: "object", additionalProperties: false,
          required: ["title","evidence","friction","example"],
          properties: { title: { type: "string" }, evidence: { type: "string" }, friction: { type: "string" }, example: { type: "string" } },
        }},
      },
    },
    variants: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["evidence", "headline", "cta"],
        properties: { evidence: { type: "string" }, headline: { type: "string" }, cta: { type: "string" } },
      },
    },
    fixes: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["evidence", "impact", "effort", "owner", "outcome", "check", "change", "pattern", "expected_lift", "do_not"],
        properties: {
          evidence: { type: "string" },
          impact: level,
          effort: level,
          owner: { type: "string" },
          outcome: { type: "string" },
          check: { type: "string" },
          change: { type: "string" },
          pattern: { type: "string" },
          expected_lift: { type: "string" },
          do_not: { type: "string" },
        },
      },
    },
    antipatterns: { type: "array", items: { type: "string" } },
    revenue_note: { type: "string" },
  },
} as const;
