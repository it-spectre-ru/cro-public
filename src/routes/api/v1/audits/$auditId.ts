import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/v1/audits/$auditId")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const parsedUrl = new URL(request.url);
          const auditId = decodeURIComponent(parsedUrl.pathname.split("/").pop() ?? "");
          const { handleAuditStatus } = await import("@/server/payments/payments.server");
          return await handleAuditStatus(auditId, parsedUrl.searchParams);
        } catch (error) {
          console.error("[audit] status", error);
          return Response.json(
            { error: { code: "AUDIT_UPSTREAM", message: "Не удалось прочитать статус отчёта." } },
            { status: 500, headers: { "cache-control": "private, no-store" } },
          );
        }
      },
    },
  },
});
