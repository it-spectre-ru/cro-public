import { trackNiche } from "./niche";
import { useNicheAttribution } from "./useNicheAttribution";
import { useTranslation } from "react-i18next";
import { resolveLocale } from "@/i18n";
import { useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { PredictResponse, ProReport } from "@/lib/predict-types";
import { requestPrediction } from "./requests";
import { validateUrl } from "../utils";
import { useAuditMetrics } from "./useAuditMetrics";
import { useAnalysisProgress } from "./useAnalysisProgress";
import { PREDICTION_ERRORS } from "@/i18n/prediction";
import { useRestoreAudit } from "./useRestoreAudit";

import { EXAMPLE_CACHE_MS, INPUT_FOCUS_MS, RESULT_FOCUS_MS } from "./constants";

export function useAuditScreen() {
  const { t, i18n } = useTranslation("audit");
  const locale = resolveLocale(i18n.language);
  const navigate = useNavigate();
  const attribution = useNicheAttribution();
  const [url, setUrl] = useState("");
  const [clientError, setClientError] = useState<{
    field: "main" | "niche";
    key: NonNullable<ReturnType<typeof validateUrl>>;
  } | null>(null);
  const [phase, setPhase] = useState<"idle" | "loading" | "done">("idle");
  const [report, setReport] = useState<PredictResponse | null>(null);
  const [pro, setPro] = useState<ProReport | null>(null);
  const metrics = useAuditMetrics(report);
  const analysis = useAnalysisProgress();
  const examples = useRef(new Map<string, { report: PredictResponse; expires: number }>());
  const inputRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLElement>(null);
  const focusTimerRef = useRef<number | null>(null);
  const predictAbortRef = useRef<AbortController | null>(null);

  const scheduleFocus = useCallback((getElement: () => HTMLElement | null, delayMs: number) => {
    if (focusTimerRef.current !== null) window.clearTimeout(focusTimerRef.current);
    focusTimerRef.current = window.setTimeout(() => {
      focusTimerRef.current = null;
      getElement()?.focus();
    }, delayMs);
  }, []);

  useEffect(function registerAuditCleanup() {
    return function cancelPendingAuditWork() {
      if (focusTimerRef.current !== null) window.clearTimeout(focusTimerRef.current);
      predictAbortRef.current?.abort();
    };
  }, []);

  const showAudit = useCallback(
    (restoredReport: PredictResponse, restoredPro: ProReport | null) => {
      setReport(restoredReport);
      setPro(restoredPro);
      setPhase("done");
    },
    [],
  );
  const clearReport = useCallback(() => {
    predictAbortRef.current?.abort();
    predictAbortRef.current = null;
    setPhase("idle");
    setReport(null);
    setPro(null);
    setClientError(null);
  }, []);
  const { confirming, payNote, clearRestoration, markUnlocked } = useRestoreAudit(
    showAudit,
    clearReport,
  );

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const niche = new FormData(event.currentTarget).get("niche");
    const problem = validateUrl(url);
    const isNiche = typeof niche === "string";
    setClientError(problem ? { field: isNiche ? "niche" : "main", key: problem } : null);
    if (problem) {
      event.currentTarget.querySelector<HTMLInputElement>("input[type=url]")?.focus();
      return;
    }
    if (isNiche) {
      trackNiche("cta_audit_clicked", niche);
      document.getElementById("audit-title")?.scrollIntoView();
      void runAudit(url, false, niche);
    } else void runAudit(url, false, attribution);
  }

  function selectExample(value: string) {
    setUrl(value);
    void runAudit(value, true);
  }

  async function runAudit(value: string, isExample = false, niche?: string) {
    if (predictAbortRef.current || confirming) return;
    setClientError(null);
    clearRestoration();
    metrics.start(niche);
    const trimmedUrl = value.trim();
    const cacheKey = isExample ? `${locale}:${trimmedUrl}` : null;
    const cached = cacheKey && examples.current.get(cacheKey);
    if (cached && cached.expires > Date.now()) {
      metrics.ready(cached.report, true);
      showAudit(cached.report, null);
      scheduleFocus(() => resultRef.current, RESULT_FOCUS_MS);
      return;
    }
    const controller = new AbortController();
    predictAbortRef.current = controller;
    analysis.start();
    setPhase("loading");
    setReport(null);
    setPro(null);
    try {
      const payload = await requestPrediction(
        trimmedUrl,
        locale,
        niche,
        controller.signal,
        analysis.advance,
      );
      if (controller.signal.aborted) return;
      if (payload.public_report) {
        await analysis.finish();
        if (controller.signal.aborted) return;
        if (cacheKey) {
          examples.current.set(cacheKey, {
            report: payload,
            expires: Date.now() + EXAMPLE_CACHE_MS,
          });
        }
        metrics.ready(payload);
        showAudit(payload, null);
        scheduleFocus(() => resultRef.current, RESULT_FOCUS_MS);
      } else {
        setReport(payload);
        setPhase("idle");
      }
    } catch {
      if (controller.signal.aborted) return;
      setReport({
        input_url: trimmedUrl,
        report_id: null,
        public_report: null,
        error: {
          code: "NETWORK",
          message: "",
        },
      });
      setPhase("idle");
    } finally {
      if (predictAbortRef.current === controller) predictAbortRef.current = null;
    }
  }

  const reset = useCallback(() => {
    clearRestoration();
    clearReport();
    scheduleFocus(() => inputRef.current, INPUT_FOCUS_MS);
  }, [clearReport, clearRestoration, scheduleFocus]);

  const errorCode = !report?.public_report ? report?.error?.code : undefined;
  const errorKey =
    errorCode && Object.hasOwn(PREDICTION_ERRORS, errorCode)
      ? PREDICTION_ERRORS[errorCode as keyof typeof PREDICTION_ERRORS]
      : "errorGeneric";

  function changeUrl(value: string) {
    setUrl(value);
    setClientError(null);
  }

  const unlockReport = useCallback(
    (unlockedPro: ProReport, auditId: string, downloadUrl: string) => {
      for (const [key, entry] of examples.current) {
        if (entry.report.report_id === auditId) examples.current.delete(key);
      }
      setReport((current) =>
        current?.report_id === auditId ? { ...current, download_url: downloadUrl } : current,
      );
      setPro(unlockedPro);
      markUnlocked(auditId);
      void navigate({
        to: "/",
        search: (search) => ({
          ...search,
          niche: search.niche,
          lang: resolveLocale(search.lang),
          audit_id: auditId,
          payment: undefined,
          order_id: undefined,
        }),
        replace: true,
        resetScroll: false,
      });
    },
    [markUnlocked, navigate],
  );

  return {
    url,
    attribution,
    changeUrl,
    selectExample,
    phase,
    report,
    pro,
    confirming,
    payNote,
    analysis,
    serverError: errorCode ? t(errorKey) : null,
    clientError: clientError?.field === "main" ? t(clientError.key) : null,
    nicheError: clientError?.field === "niche" ? t(clientError.key) : null,
    inputRef,
    resultRef,
    onSubmit,
    reset,
    unlockReport,
  };
}
