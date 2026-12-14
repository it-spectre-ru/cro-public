import { useTranslation } from "react-i18next";
import { resolveLocale } from "@/i18n";
import { useCallback, useEffect, useState } from "react";
import type { AuditStatus, PredictResponse, ProReport } from "@/lib/predict-types";
import { safeCheckoutUrl } from "../utils";
import { PAYMENT_STATUS_INTERVAL_MS } from "./constants";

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
  onUnlocked: (report: ProReport, auditId: string) => void,
) {
  const { t, i18n } = useTranslation("report");
  const locale = resolveLocale(i18n.language);
  const [gateMessage, setGateMessage] = useState<InvoiceMessage | null>(null);
  const [paying, setPaying] = useState(false);
  const [pstOrder, setPstOrder] = useState<PstOrderState | null>(null);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [copiedField, setCopiedField] = useState<"address" | "amount" | null>(null);
  const [checkingPayment, setCheckingPayment] = useState(false);

  const checkPstPaymentStatus = useCallback(
    async (auditId: string, orderUuid: string, manual = false) => {
      if (manual) setCheckingPayment(true);
      try {
        const res = await fetch(
          `${import.meta.env.BASE_URL}api/v1/audits/${encodeURIComponent(auditId)}?order_id=${encodeURIComponent(orderUuid)}`,
          { cache: "no-store" },
        );
        if (!res.ok) return false;
        const data = (await res.json()) as AuditStatus & { order_status?: string };
        if (data.is_paid && data.pro_report) {
          setPstOrder(null);
          setGateMessage(null);
          onUnlocked(data.pro_report, auditId);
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
        if (manual) setGateMessage("invoiceCheckFailed");
      } finally {
        if (manual) setCheckingPayment(false);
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
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 2000);
    } catch {
      return;
    }
  }, []);

  const handleCheckout = useCallback(async () => {
    setPaying(true);
    setGateMessage(null);
    if (!report.report_id) {
      setGateMessage("invoiceNeedsReport");
      setPaying(false);
      return;
    }
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}api/v1/payments/create-checkout`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          audit_id: report.report_id,
          target_url: report.input_url,
          lang: locale,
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
        checkout_url?: string;
      };
      if (payload.status === "paid") {
        await checkPstPaymentStatus(report.report_id, payload.order_uuid ?? "", true);
        return;
      }
      if (payload.provider === "pst" && payload.order_uuid) {
        setSelectedVariantIdx(0);
        setPstOrder({
          orderUuid: payload.order_uuid,
          amount: payload.amount ?? "19.00",
          currency: payload.currency ?? "USD",
          expiresAt: payload.expires_at ?? null,
          status: payload.status ?? "pending",
          variants: Array.isArray(payload.variants) ? payload.variants : [],
        });
        return;
      }
      if (payload.checkout_url && safeCheckoutUrl(payload.checkout_url)) {
        window.location.assign(payload.checkout_url);
        return;
      }
      setGateMessage("invoiceUnavailable");
    } catch {
      setGateMessage("invoiceNetworkError");
    } finally {
      setPaying(false);
    }
  }, [report.input_url, report.report_id, checkPstPaymentStatus, locale]);

  const activeVariant = pstOrder?.variants[selectedVariantIdx] ?? pstOrder?.variants[0];

  function closeOrder() {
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
    setSelectedVariantIdx,
    copiedField,
    checkingPayment,
    handleCheckout,
    handleCopy,
    closeOrder,
    checkPayment,
  };
}
