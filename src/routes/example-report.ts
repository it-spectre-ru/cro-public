import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/example-report")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { sampleReport } = await import("@/server/sample-report.server");
        return sampleReport(new URL(request.url).searchParams);
      },
    },
  },
});
