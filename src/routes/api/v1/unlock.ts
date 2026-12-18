import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/v1/unlock")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { handleUnlockRequest } = await import("@/server/reports/unlock-route.server");
          return await handleUnlockRequest(request);
        } catch (error) {
          console.error("[unlock]", error);
          return Response.json(
            {
              gated_report: null,
              error: { code: "PAYMENT_REQUIRED", message: "Оплата ещё не подключена. Правки остаются закрытыми." },
            },
            { status: 403 },
          );
        }
      },
    },
  },
});
