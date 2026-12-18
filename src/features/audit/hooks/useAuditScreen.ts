import { trackNiche, useNicheAttribution } from "./useNicheSelection";
import { useTranslation } from "react-i18next";
import { resolveLocale } from "@/i18n";
import { useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { PredictResponse, ProReport, StepIndex } from "@/lib/predict-types";
import { validateUrl } from "../utils";
import { useAuditMetrics } from "./useAuditMetrics";
import { useAnalysisProgress } from "./useAnalysisProgress";
import { PREDICTION_ERRORS } from "@/i18n/prediction";
import { useRestoreAudit } from "./useRestoreAudit";

const EXAMPLE_CACHE_MS = 30 * 60 * 1000;

async function readPrediction(
  response: Response,
  onStep?: (step: StepIndex) => void,
): Promise<PredictResponse> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/x-ndjson") || !response.body) {
    const text = await response.text();
    try {
      return JSON.parse(text) as PredictResponse;
    } catch {
      throw new Error(`Invalid prediction response (HTTP ${response.status})`);
    }
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let result: PredictResponse | null = null;
  const consume = (line: string) => {
    if (!line.trim()) return;
    const event = JSON.parse(line) as {
      type?: string;
      step?: StepIndex;
      payload?: PredictResponse;
    };
    if (event.type === "step" && event.step) onStep?.(event.step);
    if (event.type === "result" && event.payload) result = event.payload;
  };
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) consume(line);
  }
  if (buffer.trim()) consume(buffer);
  if (!result) {
    throw new Error(`Prediction stream ended before returning a result (HTTP ${response.status}).`);
  }
  return result;
}

export function useAuditScreen() {
  const { t, i18n } = useTranslation("audit");
  const locale = resolveLocale(i18n.language);
  const navigate = useNavigate();
  const attribution = useNicheAttribution();
  const [url, setUrl] = useState("");
  const [clientError, setClientError] = useState<ReturnType<typeof validateUrl>>(null);
  const [phase, setPhase] = useState<"idle" | "loading" | "done">("idle");
  const [report, setReport] = useState<PredictResponse | null>(null);
  const [pro, setPro] = useState<ProReport | null>(null);
  const metrics = useAuditMetrics(report);
  const analysis = useAnalysisProgress(phase === "loading");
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
  const { confirming, payNote, clearRestoration } = useRestoreAudit(showAudit);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const niche = new FormData(event.currentTarget).get("niche");
    if (typeof niche === "string") {
      trackNiche("cta_audit_clicked", niche);
      if (!validateUrl(url)) document.getElementById("audit-title")?.scrollIntoView();
      else event.currentTarget.querySelector<HTMLInputElement>("input[type=url]")?.focus();
      void runAudit(url, false, niche);
    } else void runAudit(url, false, attribution);
  }

  function selectExample(value: string) {
    setUrl(value);
    void runAudit(value, true);
  }

  async function runAudit(value: string, isExample = false, niche?: string) {
    if (predictAbortRef.current || confirming) return;
    const problem = validateUrl(value);
    setClientError(problem);
    if (problem) return;
    clearRestoration();
    metrics.start(niche);
    const trimmedUrl = value.trim();
    const cacheKey = isExample ? `${locale}:${trimmedUrl}` : null;
    const cached = cacheKey && examples.current.get(cacheKey);
    if (cached && cached.expires > Date.now()) {
      metrics.ready(cached.report, true);
      showAudit(cached.report, null);
      scheduleFocus(() => resultRef.current, 50);
      return;
    }
    const controller = new AbortController();
    predictAbortRef.current = controller;
    setPhase("loading");
    setReport(null);
    setPro(null);
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}api/v1/predict`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json",
        },
        body: JSON.stringify({
          url: trimmedUrl,
          lang: locale,
          ...(niche ? { niche, utm_content: niche + "_niche_example" } : {}),
        }),
        signal: controller.signal,
      });
      const payload = await readPrediction(response);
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
        scheduleFocus(() => resultRef.current, 50);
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
    setPhase("idle");
    setReport(null);
    setPro(null);
    setClientError(null);
    scheduleFocus(() => inputRef.current, 30);
  }, [clearRestoration, scheduleFocus]);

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
    [navigate],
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
    clientError: clientError ? t(clientError) : null,
    inputRef,
    resultRef,
    onSubmit,
    reset,
    unlockReport,
  };
}
