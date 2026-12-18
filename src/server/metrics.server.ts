import { createHash } from "node:crypto";

export function metricsEnabled() {
  return process.env.VITE_AUDIT_METRICS === "true";
}

// The audit UUID grants access. Never expose it to analytics.
export function traceId(id: string) {
  return createHash("sha256").update(id).digest("hex").slice(0, 32);
}

export function record(event: string, fields: Record<string, unknown>, source = "server") {
  if (!metricsEnabled()) return;
  console.info(JSON.stringify({ ...fields, source, event, at: Date.now() }));
}

type Stage = "fetch" | "parse" | "benchmarks" | "llm" | "visual" | "pdf";

export class AuditTrace {
  readonly trace_id: string;
  readonly durations: Partial<Record<Stage, number>> = {};
  forecastHit = false;
  shared?: string;

  constructor(readonly auditId: string = crypto.randomUUID()) {
    this.trace_id = traceId(auditId);
  }

  start(stage: Stage) {
    const start = performance.now();
    return (ok: boolean) => {
      const ms = Math.round((performance.now() - start) * 100) / 100;
      this.durations[stage] = (this.durations[stage] ?? 0) + ms;
      record("pipeline_stage", { trace_id: this.trace_id, stage, ms, ok });
    };
  }

  async measure<T>(stage: Stage, work: () => Promise<T>) {
    const end = this.start(stage);
    try {
      const result = await work();
      end(true);
      return result;
    } catch (error) {
      end(false);
      throw error;
    }
  }

  get metrics() {
    return {
      trace_id: this.trace_id,
      html_cache_hit: false,
      forecast_cache_hit: this.forecastHit,
      fetch_ms: this.durations.fetch ?? 0,
      shared_trace_id: this.shared,
    };
  }
}
