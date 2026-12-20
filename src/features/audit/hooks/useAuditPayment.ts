import { resolveLocale } from "@/i18n/locale";
import { useTranslation } from "react-i18next";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AuditStatus, PredictResponse, ProReport } from "@/lib/predict-types";
import { trackAction } from "./useAuditMetrics";
import { COPY_FEEDBACK_MS, PAYMENT_STATUS_INTERVAL_MS } from "./constants";

type InvoiceMessage =
  | "invoiceExpired"
  | "invoiceFailed"
  | "invoicePending"
  | "invoiceCheckFailed"
  | "invoiceNeedsReport"
  | "invoiceUnavailable"
  | "invoiceNetworkError";

type PstVariant = {
  network: string;
  token: string;
  address: string;
  amount: string;
  rate?: string;
};

type PstOrderState = {
  orderUuid: string;
  amount: string;
  currency: string;
  expiresAt: string | null;
  status: string;
  variants: PstVariant[];
};

function startPaymentStatusPolling(checkStatus: () => Promise<boolean>) {
  const timer = window.setInterval(function pollPaymentStatus() {
    void checkStatus();
  }, PAYMENT_STATUS_INTERVAL_MS);

  return () => window.clearInterval(timer);
}

export function useAuditPayment(
  report: PredictResponse,
  pro: ProReport | null,
  onUnlocked: (report: ProReport, auditId: string, downloadUrl: string) => void,
) {
  const { t, i18n } = useTranslation("report");
  const lang = resolveLocale(i18n.language);
  const [gateMessage, setGateMessage] = useState<InvoiceMessage | null>(null);
  const [paying, setPaying] = useState(false);
  const [pstOrder, setPstOrder] = useState<PstOrderState | null>(null);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [copiedField, setCopiedField] = useState<"address" | "amount" | null>(null);
  const [checkingPayment, setCheckingPayment] = useState(false);
  const copySequence = useRef(0);
  const paymentCheck = useRef<AbortController | null>(null);
  const checkoutRequest = useRef<AbortController | null>(null);

  useEffect(function cancelPaymentRequestsOnUnmount() {
    return () => {
      paymentCheck.current?.abort();
      checkoutRequest.current?.abort();
      copySequence.current = 0;
    };
  }, []);

  const checkPstPaymentStatus = useCallback(
    async (auditId: string, orderUuid: string, manual = false) => {
      if (paymentCheck.current) return false;
      const controller = new AbortController();
      paymentCheck.current = controller;
      if (manual) setCheckingPayment(true);
      try {
        const res = await fetch(
          `${import.meta.env.BASE_URL}api/v1/audits/${encodeURIComponent(auditId)}?order_id=${encodeURIComponent(orderUuid)}`,
          { cache: "no-store", signal: controller.signal },
        );
        if (!res.ok) throw new Error("Could not check payment");
        const data = (await res.json()) as AuditStatus & { order_status?: string };
        if (controller.signal.aborted) return false;
        if (data.is_paid && data.pro_report && data.download_url) {
          setPstOrder(null);
          setGateMessage(null);
          onUnlocked(data.pro_report, auditId, data.download_url);
          return true;
        }
        if (data.order_status === "expired" || data.order_status === "failed") {
          setPstOrder((prev) => (prev ? { ...prev, status: data.order_status! } : null));
          setGateMessage(data.order_status === "expired" ? "invoiceExpired" : "invoiceFailed");
          return true;
        }
        if (manual) {
          setGateMessage("invoicePending");
        }
      } catch {
        if (manual && !controller.signal.aborted) setGateMessage("invoiceCheckFailed");
      } finally {
        if (paymentCheck.current === controller) {
          paymentCheck.current = null;
          if (manual && !controller.signal.aborted) setCheckingPayment(false);
        }
      }
      return false;
    },
    [onUnlocked],
  );

  const auditId = report.report_id;
  const orderUuid = pstOrder?.orderUuid;
  const orderStatus = pstOrder?.status;
  const hasProReport = Boolean(pro);

  useEffect(
    function watchPaymentStatus() {
      if (!auditId || !orderUuid || hasProReport) return;
      if (orderStatus === "expired" || orderStatus === "failed") return;

      return startPaymentStatusPolling(() => checkPstPaymentStatus(auditId, orderUuid));
    },
    [auditId, orderUuid, orderStatus, hasProReport, checkPstPaymentStatus],
  );

  const handleCopy = useCallback(async (value: string, field: "address" | "amount") => {
    const sequence = ++copySequence.current;
    setCopiedField(null);
    try {
      await navigator.clipboard.writeText(value);
      if (sequence !== copySequence.current) return;
      setCopiedField(field);
      window.setTimeout(() => {
        if (sequence === copySequence.current) setCopiedField(null);
      }, COPY_FEEDBACK_MS);
    } catch {
      return;
    }
  }, []);

  const handleCheckout = useCallback(async () => {
    if (checkoutRequest.current) return;
    if (!report.report_id) {
      setGateMessage("invoiceNeedsReport");
      return;
    }
    const controller = new AbortController();
    trackAction("checkout_started", report.trace_id);
    checkoutRequest.current = controller;
    setPaying(true);
    setGateMessage(null);
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}api/v1/payments/create-checkout`, {
        method: "POST",
        signal: controller.signal,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          lang,
          audit_id: report.report_id,
          target_url: report.input_url,
        }),
      });
      const payload = (await response.json()) as {
        provider?: string;
        order_uuid?: string;
        payment_id?: string;
        amount?: string;
        currency?: string;
        expires_at?: string | null;
        status?: string;
        variants?: PstVariant[];
      };
      if (controller.signal.aborted) return;
      if (!response.ok) {
        setGateMessage("invoiceUnavailable");
        return;
      }
      if (payload.status === "paid") {
        await checkPstPaymentStatus(report.report_id, payload.order_uuid ?? "", true);
        return;
      }
      if (payload.provider === "pst" && payload.order_uuid && payload.amount && payload.variants?.length) {
        setSelectedVariantIdx(0);
        setPstOrder({
          orderUuid: payload.order_uuid,
          amount: payload.amount,
          currency: payload.currency ?? "USD",
          expiresAt: payload.expires_at ?? null,
          status: payload.status ?? "pending",
          variants: payload.variants,
        });
        return;
      }
      setGateMessage("invoiceUnavailable");
    } catch {
      if (!controller.signal.aborted) setGateMessage("invoiceNetworkError");
    } finally {
      checkoutRequest.current = null;
      if (!controller.signal.aborted) setPaying(false);
    }
  }, [lang, report.input_url, report.report_id, report.trace_id, checkPstPaymentStatus]);

  const activeVariant = pstOrder?.variants[selectedVariantIdx] ?? pstOrder?.variants[0];

  function selectVariant(index: number) {
    copySequence.current++;
    setCopiedField(null);
    setSelectedVariantIdx(index);
  }

  function closeOrder() {
    paymentCheck.current?.abort();
    paymentCheck.current = null;
    setCheckingPayment(false);
    setGateMessage(null);
    copySequence.current++;
    setCopiedField(null);
    setPstOrder(null);
  }

  function checkPayment() {
    if (report.report_id && pstOrder) {
      void checkPstPaymentStatus(report.report_id, pstOrder.orderUuid, true);
    }
  }

  return {
    gateMessage: gateMessage ? t(gateMessage) : null,
    paying,
    pstOrder,
    activeVariant,
    selectedVariantIdx,
    setSelectedVariantIdx: selectVariant,
    copiedField,
    checkingPayment,
    handleCheckout,
    handleCopy,
    closeOrder,
    checkPayment,
  };
}
