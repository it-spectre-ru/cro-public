import enAudit from "./locales/en/audit.json" with { type: "json" };
import enCommon from "./locales/en/common.json" with { type: "json" };
import enReport from "./locales/en/report.json" with { type: "json" };
import ruAudit from "./locales/ru/audit.json" with { type: "json" };
import ruCommon from "./locales/ru/common.json" with { type: "json" };
import ruReport from "./locales/ru/report.json" with { type: "json" };

export const resources = {
  en: { common: enCommon, audit: enAudit, report: enReport },
  ru: { common: ruCommon, audit: ruAudit, report: ruReport },
} as const;
