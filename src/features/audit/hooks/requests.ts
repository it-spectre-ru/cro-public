import type { AuditStatus, StepIndex } from "@/lib/predict-types";
import type { Locale } from "@/i18n";
import { readPrediction } from "@/lib/prediction-stream";

export async function requestPrediction(
  trimmedUrl: string,
  locale: Locale,
  niche: string | undefined,
  signal: AbortSignal,
  onStep: (step: StepIndex) => void,
) {
  const response = await fetch(`${import.meta.env.BASE_URL}api/v1/predict`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/x-ndjson, application/json",
    },
    body: JSON.stringify({
      url: trimmedUrl,
      lang: locale,
      ...(niche ? { niche, utm_content: niche + "_niche_example" } : {}),
    }),
    signal,
  });
  return readPrediction(response, onStep);
}
export type PstVariant = {
  network: string;
  token: string;
  address: string;
  amount: string;
  rate?: string;
};

export async function requestPaymentStatus(
  auditId: string,
  orderUuid: string,
  signal: AbortSignal,
) {
  const res = await fetch(
    `${import.meta.env.BASE_URL}api/v1/audits/${encodeURIComponent(auditId)}?order_id=${encodeURIComponent(orderUuid)}`,
    { cache: "no-store", signal },
  );
  if (!res.ok) throw new Error("Could not check payment");
  return (await res.json()) as AuditStatus & { order_status?: string };
}
export async function requestCheckout(
  auditId: string,
  targetUrl: string,
  lang: Locale,
  signal: AbortSignal,
) {
  const response = await fetch(`${import.meta.env.BASE_URL}api/v1/payments/create-checkout`, {
    method: "POST",
    signal,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      lang,
      audit_id: auditId,
      target_url: targetUrl,
    }),
  });
  if (!response.ok) return null;
  return (await response.json()) as {
    provider?: string;
    order_uuid?: string;
    payment_id?: string;
    amount?: string;
    currency?: string;
    expires_at?: string | null;
    status?: string;
    variants?: PstVariant[];
  };
}
