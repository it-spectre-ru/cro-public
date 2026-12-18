import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/v1/report-delivery/cancel")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        (await import("@/server/delivery/report-delivery.server")).handleReminderCancellation(request),
      POST: async ({ request }) =>
        (await import("@/server/delivery/report-delivery.server")).handleReminderCancellation(request),
    },
  },
});
