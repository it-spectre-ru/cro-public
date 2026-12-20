import { useTranslation } from "react-i18next";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import type { AuditStatus, PredictResponse, ProReport } from "@/lib/predict-types";
import { PAYMENT_RESTORE_ATTEMPTS, PAYMENT_RESTORE_INTERVAL_MS } from "./constants";

type RestoreAudit = (report: PredictResponse, pro: ProReport | null) => void;

async function fetchSavedAudit(url: string, signal: AbortSignal): Promise<AuditStatus | null> {
  try {
    const response = await fetch(url, { cache: "no-store", signal });
    return response.ok ? ((await response.json()) as AuditStatus) : null;
  } catch {
    return null;
  }
}

async function findSavedAudit(
  auditId: string,
  orderId: string | null,
  waitForPayment: boolean,
  signal: AbortSignal,
): Promise<AuditStatus | null> {
  const query = orderId ? `?order_id=${encodeURIComponent(orderId)}` : "";
  const url = `${import.meta.env.BASE_URL}api/v1/audits/${encodeURIComponent(auditId)}${query}`;
  const attempts = waitForPayment ? PAYMENT_RESTORE_ATTEMPTS : 1;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (attempt > 0) {
      await new Promise((resolve) => window.setTimeout(resolve, PAYMENT_RESTORE_INTERVAL_MS));
    }
    if (signal.aborted) return null;

    const audit = await fetchSavedAudit(url, signal);
    if (signal.aborted) return null;
    if (audit?.free_report && (!waitForPayment || (audit.is_paid && audit.pro_report))) {
      return audit;
    }
  }

  return null;
}

function toRestoredReport(audit: AuditStatus): PredictResponse {
  return {
    trace_id: audit.trace_id,
    input_url: audit.target_url,
    report_id: audit.audit_id,
    public_report: audit.free_report,
    download_url: audit.download_url,
    error: null,
  };
}

export function useRestoreAudit(onRestore: RestoreAudit, clearReport: () => void) {
  const { t } = useTranslation("audit");
  const [confirming, setConfirming] = useState(false);
  const [payNote, setPayNote] = useState<
    "paymentPending" | "paymentCancelled" | "savedReportUnavailable" | null
  >(null);

  const pending = useRef<AbortController | null>(null);
  const navigate = useNavigate({ from: "/" });
  const auditId = useSearch({ from: "/", select: (s) => s.audit_id });
  const orderId = useSearch({ from: "/", select: (s) => s.order_id });
  const payment = useSearch({ from: "/", select: (s) => s.payment });
  const [restoring, setRestoring] = useState(Boolean(auditId && payment !== "cancel"));
  const hasAuditParams = auditId !== undefined || orderId !== undefined || payment !== undefined;
  const displayed = useRef<string | null>(null);
  const markDisplayed = useCallback((id: string) => {
    displayed.current = id;
  }, []);

  const clearRestoration = useCallback(
    (replace = true) => {
      displayed.current = null;
      pending.current?.abort();
      pending.current = null;
      setRestoring(false);
      setConfirming(false);
      setPayNote(null);
      if (hasAuditParams) {
        void navigate({
          search: (prev) => ({
            ...prev,
            audit_id: undefined,
            payment: undefined,
            order_id: undefined,
          }),
          replace,
          resetScroll: false,
        });
      }
    },
    [hasAuditParams, navigate],
  );

  const syncReport = useCallback(() => {
    const previous = pending.current;
    pending.current = null;
    const keepDisplayed = auditId === displayed.current && !orderId && !payment;
    displayed.current = null;
    setRestoring(false);
    setConfirming(false);
    setPayNote(null);
    if (!auditId) {
      if (previous) clearReport();
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    if (!keepDisplayed) {
      clearReport();
      if (payment === "cancel") {
        setPayNote("paymentCancelled");
      } else {
        const waitForPayment = payment === "success";
        setRestoring(true);
        setConfirming(waitForPayment);
        void findSavedAudit(auditId, orderId ?? null, waitForPayment, controller.signal).then(
          (audit) => {
            if (controller.signal.aborted) return;
            if (audit) {
              onRestore(toRestoredReport(audit), audit.is_paid ? audit.pro_report : null);
            } else {
              setPayNote(waitForPayment ? "paymentPending" : "savedReportUnavailable");
            }
            setRestoring(false);
            setConfirming(false);
          },
        );
      }
    }
    return () => controller.abort();
  }, [auditId, orderId, payment, clearReport, onRestore]);

  useEffect(() => syncReport(), [syncReport]);

  return {
    restoring,
    confirming,
    clearRestoration,
    markDisplayed,
    payNote: payNote ? t(payNote) : null,
  };
}
