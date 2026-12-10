import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  type AuditStatus,
  type PredictEvent,
  type PredictResponse,
  type ProReport,
  type StepIndex,
} from "@/lib/predict-types";

const PRIVATE_HOST =
  /^(localhost|127\.0\.0\.1|0\.0\.0\.0|10\..*|192\.168\..*|172\.16\..*)$|\.(?:local|internal)$/;
const BARE_DOMAIN = /^[\p{L}\d-]+(?:\.[\p{L}\d-]+)+(?=[:/?#]|$)/u;

function validateUrl(value: string) {
  if (!value) return "Введите адрес страницы.";
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return "Введите полный адрес, например https://example.ru";
  }
  if (url.protocol !== "https:") return "Укажите адрес с https://";
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (PRIVATE_HOST.test(host)) return "Укажите публичный адрес сайта.";
  if (!host.includes(".")) return "Укажите домен, например https://example.ru";
  return null;
}

async function readPrediction(
  response: Response,
  onStep: (step: StepIndex) => void,
): Promise<PredictResponse> {
  if (!response.headers.get("content-type")?.includes("application/x-ndjson") || !response.body) {
    try {
      return (await response.json()) as PredictResponse;
    } catch {
      throw new Error(`Сервис вернул ошибку HTTP ${response.status}. Попробуйте ещё раз.`);
    }
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let result: PredictResponse | null = null;
  const consume = (line: string) => {
    if (!line.trim()) return;
    const event = JSON.parse(line) as PredictEvent;
    if (event.type === "step") onStep(event.step);
    if (event.type === "result") result = event.payload;
  };
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) consume(line);
  }
  consume(buffer + decoder.decode());
  if (!result) throw new Error("Связь прервалась до получения отчёта. Попробуйте ещё раз.");
  return result;
}

export function usePageAudit() {
  const [url, setUrl] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const [serviceError, setServiceError] = useState<string | null>(null);
  const [phase, setPhase] = useState<"idle" | "loading" | "confirming">("idle");
  const [step, setStep] = useState<StepIndex>(1);
  const [report, setReport] = useState<PredictResponse | null>(null);
  const [pro, setPro] = useState<ProReport | null>(null);
  const [paymentNote, setPaymentNote] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLElement>(null);
  const request = useRef<AbortController | null>(null);
  const returnToInput = useRef(false);

  useEffect(() => {
    if (report) {
      resultRef.current?.focus();
    } else if (returnToInput.current && phase === "idle") {
      inputRef.current?.focus();
      returnToInput.current = false;
    }
  }, [report, phase]);

  useEffect(() => () => request.current?.abort(), []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const auditId = params.get("audit_id");
    const payment = params.get("payment");
    const orderId = params.get("order_id");
    if (!auditId) return;
    if (payment === "cancel") {
      setPaymentNote("Оплата отменена. Закрытая часть отчёта не открывалась.");
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    const maxAttempts = payment === "success" ? 15 : 1;
    if (payment === "success") setPhase("confirming");

    async function restore(id: string) {
      const query = orderId ? `?order_id=${encodeURIComponent(orderId)}` : "";
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        if (attempt) await new Promise((resolve) => window.setTimeout(resolve, 3000));
        if (controller.signal.aborted) return;
        try {
          const response = await fetch(
            `${import.meta.env.BASE_URL}api/v1/audits/${encodeURIComponent(id)}${query}`,
            {
              cache: "no-store",
              signal: controller.signal,
            },
          );
          if (!response.ok) continue;
          const audit = (await response.json()) as AuditStatus;
          if (!audit.free_report || controller.signal.aborted) continue;
          const paidReport = audit.is_paid ? audit.pro_report : null;
          if (maxAttempts > 1 && !paidReport) continue;
          setReport({
            input_url: audit.target_url,
            report_id: audit.audit_id,
            public_report: audit.free_report,
            error: null,
          });
          setPro(paidReport);
          setPhase("idle");
          return;
        } catch {
          if (controller.signal.aborted) return;
        }
      }
      if (!controller.signal.aborted && payment === "success") {
        setPhase("idle");
        setPaymentNote(
          "Оплата ещё не подтверждена. Если перевод уже отправлен, обновите страницу через минуту.",
        );
      }
    }
    void restore(auditId);
    return () => controller.abort();
  }, []);

  function updateUrl(value: string) {
    setUrl(value);
    setInputError(null);
    setServiceError(null);
  }

  function changeUrl(event: ChangeEvent<HTMLInputElement>) {
    updateUrl(event.target.value);
  }

  function chooseExample(value: string) {
    updateUrl(value);
    inputRef.current?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (phase !== "idle") return;
    const entered = url.trim();
    const target = BARE_DOMAIN.test(entered) ? `https://${entered}` : entered;
    const problem = validateUrl(target);
    setInputError(problem);
    if (problem) {
      inputRef.current?.focus();
      return;
    }
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setUrl(target);
    setServiceError(null);
    setPaymentNote(null);
    setStep(1);
    setPhase("loading");
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}api/v1/predict`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/x-ndjson, application/json",
        },
        body: JSON.stringify({ url: target }),
        signal: controller.signal,
      });
      const payload = await readPrediction(response, setStep);
      if (controller.signal.aborted) return;
      if (payload.public_report) {
        setPro(null);
        setReport(payload);
      } else {
        returnToInput.current = true;
        setServiceError(
          payload.error?.message || "Не удалось собрать прогноз. Попробуйте ещё раз.",
        );
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      returnToInput.current = true;
      const message =
        error instanceof Error && !(error instanceof TypeError || error instanceof SyntaxError)
          ? error.message
          : "Проверьте соединение и попробуйте ещё раз.";
      setServiceError(message);
    } finally {
      if (!controller.signal.aborted) setPhase("idle");
    }
  }

  function reset() {
    returnToInput.current = true;
    setReport(null);
    setPro(null);
    setInputError(null);
    setServiceError(null);
  }

  function unlock(unlockedPro: ProReport, auditId: string) {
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
  }

  return {
    form: {
      url,
      inputRef,
      inputError,
      serviceError,
      paymentNote,
      phase,
      step,
      changeUrl,
      chooseExample,
      submit,
    },
    report,
    resultRef,
    pro,
    reset,
    unlock,
  };
}

export type AuditForm = ReturnType<typeof usePageAudit>["form"];
