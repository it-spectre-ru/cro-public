import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { AuditScreen } from "@features/audit";

const getReportOffer = createServerFn({ method: "GET" }).handler(async () => {
  const { freeReportDownloads, paymentsEnabled } = await import("@/server/reports/report-access.server");
  const { deliveryOptions } = await import("@/server/delivery/report-delivery-config.server");
  const { PRO_AMOUNT_CENTS } = await import("@/server/constants");
  const free = freeReportDownloads();
  return {
    free,
    price: paymentsEnabled() || free ? `$${PRO_AMOUNT_CENTS / 100}` : null,
    delivery: deliveryOptions(),
  };
});

export const Route = createFileRoute("/")({
  loader: () => getReportOffer(),
  component: Home,
});

function Home() {
  const offer = Route.useLoaderData();
  return <AuditScreen offer={offer} delivery={offer.delivery} />;
}
