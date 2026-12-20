import { useEffect, useRef } from "react";
import type { PredictResponse } from "@/lib/predict-types";

import { METRICS_ENABLED } from "./constants";

function send(event: string, fields: Record<string, unknown>) {
  if (!METRICS_ENABLED) return;
  void fetch(`${import.meta.env.BASE_URL}api/v1/metrics`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    credentials: "omit",
    referrerPolicy: "no-referrer",
    keepalive: true,
    body: JSON.stringify({ event, ...fields }),
  }).catch(() => {});
}

export function trackAction(event: "checkout_started" | "pdf_requested", trace_id?: string) {
  if (trace_id) send(event, { trace_id });
}

type Attempt = {
  attempt_id: string;
  niche: string;
  start: number;
  local: boolean;
  trace_id?: string;
};

function scheduleMetrics(pending: React.RefObject<Attempt | null>, report: PredictResponse | null) {
  const attempt = pending.current;
  const metrics = report?.metrics;
  const trace_id = report?.trace_id;
  if (!attempt || !metrics || !trace_id || attempt.trace_id !== trace_id) return;
  let frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(() => {
      if (pending.current !== attempt) return;
      pending.current = null;
      const { attempt_id, niche, start, local } = attempt;
      const ids = { attempt_id, trace_id };
      if (Number.isFinite(report?.public_report?.readiness_score))
        send("first_numbers_shown", {
          ...ids,
          niche,
          ttv_ms: Math.round(performance.now() - start),
          html_cache_hit: !local && metrics.html_cache_hit,
          forecast_cache_hit: local || metrics.forecast_cache_hit,
          fetch_ms: local ? 0 : metrics.fetch_ms,
          local,
        });
      send("preview_shown", ids);
    });
  });
  return () => cancelAnimationFrame(frame);
}
export function useAuditMetrics(report: PredictResponse | null) {
  const pending = useRef<Attempt | null>(null);

  function start(niche?: string) {
    if (!METRICS_ENABLED || !crypto.randomUUID) return;
    const attempt_id = crypto.randomUUID();
    pending.current = {
      attempt_id,
      niche: niche || "none",
      start: performance.now(),
      local: false,
    };
    send("analysis_started", { attempt_id, niche: pending.current.niche });
  }

  function ready(result: PredictResponse, local = false) {
    if (pending.current) Object.assign(pending.current, { trace_id: result.trace_id, local });
  }

  useEffect(() => scheduleMetrics(pending, report), [report]);
  return { start, ready };
}
