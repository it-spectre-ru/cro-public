import { resolveLocale } from "@/i18n/locale";
import { useTranslation } from "react-i18next";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PredictResponse, ProReport } from "@/lib/predict-types";
import { trackAction } from "./useAuditMetrics";
import { requestCheckout, requestPaymentStatus, type PstVariant } from "./requests";
import { scrollBehavior } from "./niche";
import { usePaymentCopy } from "./usePaymentCopy";
import { PAYMENT_STATUS_INTERVAL_MS } from "./constants";

type InvoiceMessage =
  | "invoiceExpired"
  | "invoiceFailed"
  | "invoicePending"
  | "invoiceCheckFailed"
  | "invoiceNeedsReport"
  | "invoiceUnavailable"
  | "invoiceNetworkError";

type PstOrderState = {
  orderUuid: string;
  amount: string;
  currency: string;
  expiresAt: string | null;
  status: string;
  variants: PstVariant[];
};

function focusCheckout(element: HTMLElement | null) {
  element?.focus({ preventScroll: true });
  element?.scrollIntoView({ block: "start", behavior: scrollBehavior() });
}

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
  const { copiedField, handleCopy, clearCopy } = usePaymentCopy();
  const [checkingPayment, setCheckingPayment] = useState(false);
  const paymentCheck = useRef<AbortController | null>(null);
  const checkoutRequest = useRef<AbortController | null>(null);

  useEffect(function cancelPaymentRequestsOnUnmount() {
    return () => {
      paymentCheck.current?.abort();
      checkoutRequest.current?.abort();
    };
  }, []);

  const checkPstPaymentStatus = useCallback(
    async (auditId: string, orderUuid: string, manual = false) => {
      if (paymentCheck.current) return false;
      const controller = new AbortController();
      paymentCheck.current = controller;
      if (manual) setCheckingPayment(true);
      try {
        const data = await requestPaymentStatus(auditId, orderUuid, controller.signal);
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
  const checkoutRef = useRef<HTMLDivElement>(null);
  const checkoutErrorRef = useRef<HTMLDivElement>(null);
  const showCheckoutError = Boolean(gateMessage && !orderUuid);
  useEffect(() => {
    if (orderUuid) focusCheckout(checkoutRef.current);
    else if (showCheckoutError) focusCheckout(checkoutErrorRef.current);
  }, [orderUuid, showCheckoutError]);

  const hasProReport = Boolean(pro);

  useEffect(
    function watchPaymentStatus() {
      if (!auditId || !orderUuid || hasProReport) return;
      if (orderStatus === "expired" || orderStatus === "failed") return;

      return startPaymentStatusPolling(() => checkPstPaymentStatus(auditId, orderUuid));
    },
    [auditId, orderUuid, orderStatus, hasProReport, checkPstPaymentStatus],
  );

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
      const payload = await requestCheckout(
        report.report_id,
        report.input_url,
        lang,
        controller.signal,
      );
      if (controller.signal.aborted) return;
      if (!payload) {
        setGateMessage("invoiceUnavailable");
        return;
      }
      if (payload.status === "paid") {
        await checkPstPaymentStatus(report.report_id, payload.order_uuid ?? "", true);
        return;
      }
      if (
        payload.provider === "pst" &&
        payload.order_uuid &&
        payload.amount &&
        payload.variants?.length
      ) {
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
    clearCopy();
    setSelectedVariantIdx(index);
  }

  function closeOrder() {
    paymentCheck.current?.abort();
    paymentCheck.current = null;
    setCheckingPayment(false);
    setGateMessage(null);
    clearCopy();
    setPstOrder(null);
  }

  function checkPayment() {
    if (report.report_id && pstOrder) {
      void checkPstPaymentStatus(report.report_id, pstOrder.orderUuid, true);
    }
  }

  return {
    checkoutRef,
    checkoutErrorRef,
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
