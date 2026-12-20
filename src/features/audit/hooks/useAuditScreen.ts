import { useNicheCatalog } from "./useNicheCatalog";
import { useAuditReturn } from "./useAuditReturn";
import { useAuditDraft } from "./useAuditDraft";
import { useReportTitle } from "./useReportTitle";
import { scrollBehavior, trackNiche } from "./niche";
import { useNicheAttribution } from "./useNicheAttribution";
import { useTranslation } from "react-i18next";
import { resolveLocale } from "@/i18n";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { auditQuery } from "@/lib/audience";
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
  const navigate = useNavigate({ from: "/" });
  const attribution = useNicheAttribution();
  const items = useNicheCatalog(locale);
  const selectedNiche = items?.find((item) => item.slug === attribution);
  const audience = useSearch({ from: "/", select: (search) => search.utm_audience });
  const query = auditQuery(locale, attribution, audience);
  const { returning, returnToTop } = useAuditReturn();
  const { url, updateDraft } = useAuditDraft();
  const [clientError, setClientError] = useState<{
    field: "main" | "niche";
    key: NonNullable<ReturnType<typeof validateUrl>>;
  } | null>(null);
  const [phase, setPhase] = useState<"idle" | "loading" | "done">("idle");
  const [report, setReport] = useState<PredictResponse | null>(null);
  const [pro, setPro] = useState<ProReport | null>(null);
  useReportTitle(report?.public_report ? report.input_url : undefined);
  const metrics = useAuditMetrics(report);
  const analysis = useAnalysisProgress();
  const lastNiche = useRef<string | undefined>(undefined);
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
  const { restoring, confirming, payNote, clearRestoration, markDisplayed } = useRestoreAudit(
    showAudit,
    clearReport,
  );

  function presentResult(result: PredictResponse) {
    showAudit(result, null);
    if (result.report_id) {
      markDisplayed(result.report_id);
      void navigate({
        to: "/",
        search: (prev) => ({
          ...prev,
          audit_id: result.report_id ?? undefined,
          payment: undefined,
          order_id: undefined,
        }),
        resetScroll: false,
      });
    }
    scheduleFocus(() => resultRef.current, RESULT_FOCUS_MS);
  }

  function cancelAudit() {
    clearReport();
    scheduleFocus(() => inputRef.current, INPUT_FOCUS_MS);
  }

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
      returnToTop();
      void runAudit(url, false, niche);
    } else void runAudit(url, false, attribution);
  }

  function selectExample(value: string) {
    returnToTop();
    void runAudit(value, true);
  }

  async function runAudit(value: string, isExample = false, niche?: string) {
    if (predictAbortRef.current || confirming) return;
    setClientError(null);
    clearRestoration();
    lastNiche.current = niche;
    metrics.start(niche);
    const trimmedUrl = value.trim();
    const cacheKey = isExample ? `${locale}:${trimmedUrl}` : null;
    const cached = cacheKey && examples.current.get(cacheKey);
    if (cached && cached.expires > Date.now()) {
      metrics.ready(cached.report, true);
      presentResult(cached.report);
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
        if (cacheKey && payload.report_id) {
          examples.current.set(cacheKey, {
            report: payload,
            expires: Date.now() + EXAMPLE_CACHE_MS,
          });
        }
        metrics.ready(payload);
        presentResult(payload);
      } else {
        setReport(payload);
        setPhase("idle");
        scheduleFocus(() => inputRef.current, INPUT_FOCUS_MS);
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
      scheduleFocus(() => inputRef.current, INPUT_FOCUS_MS);
    } finally {
      if (predictAbortRef.current === controller) predictAbortRef.current = null;
    }
  }

  function reset() {
    clearRestoration(false);
    updateDraft("");
    cancelAudit();
    window.scrollTo({ top: 0, behavior: scrollBehavior() });
  }

  function retry() {
    void runAudit(report?.input_url || url, false, lastNiche.current);
  }

  function clearUrl() {
    changeUrl("");
    inputRef.current?.focus();
  }

  const errorCode = !report?.public_report ? report?.error?.code : undefined;
  const errorKey =
    errorCode && Object.hasOwn(PREDICTION_ERRORS, errorCode)
      ? PREDICTION_ERRORS[errorCode as keyof typeof PREDICTION_ERRORS]
      : "errorGeneric";

  function changeUrl(value: string) {
    updateDraft(value);
    setReport(null);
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
      markDisplayed(auditId);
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
    [markDisplayed, navigate],
  );

  return {
    headline: audience ? t(`audiences.${audience}.headline`) : t("headline"),
    headlineAccent: audience ? t(`audiences.${audience}.headlineAccent`) : t("headlineAccent"),
    intro: audience ? t(`audiences.${audience}.intro`) : t("intro"),
    url: errorCode ? report?.input_url || url : url,
    returning,
    attribution,
    items,
    selectedNiche,
    home: import.meta.env.BASE_URL + query,
    sampleLink: import.meta.env.BASE_URL + "example-report" + query,
    restoring,
    cancelAudit,
    retry,
    clearUrl,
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
