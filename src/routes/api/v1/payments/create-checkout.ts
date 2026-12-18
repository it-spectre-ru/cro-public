import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/v1/payments/create-checkout")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { handleCreateCheckout } = await import("@/server/payments/payments.server");
          return await handleCreateCheckout(request);
        } catch (error) {
          console.error("[payment] create", error);
          return Response.json(
            { error: { code: "PAYMENT_UPSTREAM", message: "Не удалось создать оплату. Деньги не списаны." } },
            { status: 500 },
          );
        }
      },
    },
  },
});
