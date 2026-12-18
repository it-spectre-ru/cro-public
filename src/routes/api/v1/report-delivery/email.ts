import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/v1/report-delivery/email")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        (await import("@/server/delivery/report-delivery.server")).handleReportEmail(request),
    },
  },
});
