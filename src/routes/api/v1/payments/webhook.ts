import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/v1/payments/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { handlePaymentWebhook } = await import("@/server/payments/payments.server");
          return await handlePaymentWebhook(request);
        } catch (error) {
          console.error("[payment] webhook", error);
          return Response.json(
            { error: { code: "PAYMENT_UPSTREAM", message: "Вебхук не обработан." } },
            { status: 500 },
          );
        }
      },
    },
  },
});
