import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/v1/metrics")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { collect } = await import("@/server/ai/client-metrics.server");
        return collect(request);
      },
    },
  },
});
