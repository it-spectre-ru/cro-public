import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { PredictResponse, ProReport, StepIndex } from "@/lib/predict-types";
import { validateUrl } from "../utils";
import { useAnalysisProgress } from "./useAnalysisProgress";
import { useRestoreAudit } from "./useRestoreAudit";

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
      const hint =
        response.status === 504
          ? "Сервер Netlify превысил время ожидания (HTTP 504). Попробуйте более быструю модель через XAI_MODEL (например, grok-3-mini)."
          : `Сервер вернул некорректный ответ (HTTP ${response.status}).`;
      throw new Error(hint);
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
    throw new Error(`Поток ответа прервался до получения результата (HTTP ${response.status}).`);
  }
  return result;
}

export function useAuditScreen() {
  const [url, setUrl] = useState("");
  const [clientError, setClientError] = useState<string | null>(null);
  const [phase, setPhase] = useState<"idle" | "loading" | "done">("idle");
  const [report, setReport] = useState<PredictResponse | null>(null);
  const [pro, setPro] = useState<ProReport | null>(null);
  const analysis = useAnalysisProgress(phase === "loading");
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

  const showRestoredAudit = useCallback((restoredReport: PredictResponse, restoredPro: ProReport | null) => {
    setReport(restoredReport);
    if (restoredPro) setPro(restoredPro);
    setPhase("done");
  }, []);
  const { confirming, payNote } = useRestoreAudit(showRestoredAudit);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = validateUrl(url);
    setClientError(problem);
    if (problem) return;
    const trimmedUrl = url.trim();
    predictAbortRef.current?.abort();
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
        body: JSON.stringify({ url: trimmedUrl }),
        signal: controller.signal,
      });
      const payload = await readPrediction(response);
      if (controller.signal.aborted) return;
      if (payload.public_report) {
        await analysis.finish();
        if (controller.signal.aborted) return;
        setReport(payload);
        setPhase("done");
        scheduleFocus(() => resultRef.current, 50);
      } else {
        setReport(payload);
        setPhase("idle");
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      const detail = error instanceof Error && error.message ? error.message : null;
      setReport({
        input_url: trimmedUrl,
        report_id: null,
        public_report: null,
        error: {
          code: "NETWORK",
          message: detail
            ? `Не удалось связаться с сервисом прогноза: ${detail}`
            : "Не удалось связаться с сервисом прогноза. Попробуйте ещё раз.",
        },
      });
      setPhase("idle");
    }
  }

  const reset = useCallback(() => {
    setPhase("idle");
    setReport(null);
    setPro(null);
    setClientError(null);
    scheduleFocus(() => inputRef.current, 30);
  }, [scheduleFocus]);

  const serverError = report?.error && !report.public_report ? report.error : null;

  function changeUrl(value: string) {
    setUrl(value);
    setClientError(null);
  }

  const unlockReport = useCallback((unlockedPro: ProReport, auditId: string) => {
    setPro(unlockedPro);
    try {
      window.history.replaceState(
        null,
        "",
        `${import.meta.env.BASE_URL}?audit_id=${encodeURIComponent(auditId)}`,
      );
    } catch {
      return;
    }
  }, []);

  return {
    url,
    changeUrl,
    phase,
    report,
    pro,
    confirming,
    payNote,
    analysis,
    serverError,
    clientError,
    inputRef,
    resultRef,
    onSubmit,
    reset,
    unlockReport,
  };
}
