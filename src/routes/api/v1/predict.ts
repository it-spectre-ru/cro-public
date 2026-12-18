import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/v1/predict")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { handlePredictRequest } = await import("@/server/ai/predict-route.server");
          return await handlePredictRequest(request);
        } catch (error) {
          console.error("[predict] route failed", error);
          const detail = error instanceof Error ? error.message : String(error);
          return Response.json(
            {
              input_url: "",
              report_id: null,
              public_report: null,
              error: {
                code: "PREDICT_INTERNAL",
                message: `Ошибка запуска сервиса прогноза: ${detail.slice(0, 180)}`,
              },
            },
            { status: 500, headers: { "cache-control": "no-store" } },
          );
        }
      },
    },
  },
});
