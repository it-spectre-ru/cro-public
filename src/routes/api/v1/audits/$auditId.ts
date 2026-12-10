import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/v1/audits/$auditId")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const parsedUrl = new URL(request.url);
          const auditId = decodeURIComponent(parsedUrl.pathname.split("/").pop() ?? "");
          const orderId = parsedUrl.searchParams.get("order_id");
          const { handleAuditStatus } = await import("@/server/payments.server");
          return await handleAuditStatus(auditId, orderId);
        } catch (error) {
          console.error("[audit] status", error);
          return Response.json(
            { error: { code: "AUDIT_UPSTREAM", message: "Не удалось прочитать статус отчёта." } },
            { status: 500 },
          );
        }
      },
    },
  },
});
