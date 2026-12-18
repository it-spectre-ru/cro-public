import { AuditTrace, metricsEnabled } from "../metrics.server.ts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { env } from "@/lib/env.server";
import { APP_NAME } from "@/constants";
import { resolveLocale } from "@/i18n";
import {
  ExtendedPlan,
  buildAuditReportView,
  buildProPlanHtml,
  buildProReportView,
} from "@features/audit";
import type { StoredAudit } from "./audits.server.ts";
import { toProReport } from "./pro-report.ts";

export function paymentsEnabled(): boolean {
  return env("PST_PAYMENTS_ENABLED") === "true";
}

export function freeReportDownloads(): boolean {
  const flag = env("PST_PAYMENTS_ENABLED");
  return flag === undefined || flag === "false";
}

export function reportDownloadUrl(auditId: string): string {
  return `${import.meta.env.BASE_URL}api/v1/audits/${encodeURIComponent(auditId)}?download=1`;
}

export async function downloadAuditReport(
  audit: StoredAudit,
  lang: string | null,
  html = false,
): Promise<Response> {
  const headers = { "cache-control": "private, no-store", "x-content-type-options": "nosniff" };
  if (!audit.isPaid && !freeReportDownloads()) {
    return Response.json({ error: { code: "PAYMENT_REQUIRED" } }, { status: 403, headers });
  }

  const locale = resolveLocale(lang ?? audit.publicReport.locale);
  const pro = toProReport(audit.publicReport, audit.gated);
  const view = buildAuditReportView(audit.publicReport, audit.targetUrl, locale)!;
  const proView = buildProReportView(pro, view.contentLocale, locale)!;
  const safeHost = view.host.replace(/[^a-z0-9.-]+/gi, "_");
  if (!html) {
    const render = async () => {
      const { pdfDownload } = await import("../pdf/report.server");
      return pdfDownload(
        { locale, report: pro, site: audit.targetUrl, overview: audit.publicReport },
        `${APP_NAME.toLowerCase()}-pro-audit-${safeHost}`,
      );
    };
    return metricsEnabled() ? new AuditTrace(audit.id).measure("pdf", render) : render();
  }
  const extendedHtml = renderToStaticMarkup(createElement(ExtendedPlan, { plan: proView, locale }));
  return new Response(buildProPlanHtml(view, proView, audit.targetUrl, locale, extendedHtml), {
    headers: {
      ...headers,
      "content-type": "text/html; charset=utf-8",
      "content-disposition": `attachment; filename="${APP_NAME.toLowerCase()}-pro-audit-${safeHost}.html"`,
    },
  });
}
