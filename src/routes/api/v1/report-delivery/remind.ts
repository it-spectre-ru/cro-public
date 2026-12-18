import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/v1/report-delivery/remind")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        (await import("@/server/delivery/report-delivery.server")).handleReportReminders(request),
    },
  },
});
