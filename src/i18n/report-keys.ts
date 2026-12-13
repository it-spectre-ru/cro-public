import type { ZoneId, ZoneStatus } from "@/lib/predict-types";

export const ZONE_TITLE_KEYS = {
  hero: "zoneHero",
  trust: "zoneTrust",
  cta: "zoneCta",
  tech: "zoneTech",
} as const satisfies Record<ZoneId, string>;

export const ZONE_STATUS_KEYS = {
  good: "statusGood",
  risk: "statusRisk",
  bad: "statusBad",
  neutral: "statusNeutral",
} as const satisfies Record<ZoneStatus, string>;
