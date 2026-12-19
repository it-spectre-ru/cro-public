import { resolveLocale } from "../../i18n/locale.ts";
import type { PredictEvent, PredictResponse } from "@/lib/predict-types";
import { empty } from "./prediction-copy.ts";
import { runPrediction } from "./pipeline.server.ts";
import { freeReportDownloads, reportDownloadUrl } from "../reports/report-access.server.ts";

function withDownload(result: PredictResponse): PredictResponse {
  return {
    ...result,
    download_url:
      result.report_id && freeReportDownloads() ? reportDownloadUrl(result.report_id) : null,
  };
}

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || "local";
}

function readUrl(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const url = (body as { url?: unknown }).url;
  return typeof url === "string" ? url : null;
}

export async function handlePredictRequest(request: Request): Promise<Response> {
  let locale = resolveLocale(request.headers.get("accept-language")?.slice(0, 2));
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json(empty("", "INVALID_JSON", locale), { status: 400 });
    }

    locale = resolveLocale((body as { lang?: unknown } | null)?.lang ?? locale);
    const url = readUrl(body);
    if (!url?.trim()) {
      return Response.json(empty("", "INVALID_URL", locale), { status: 400 });
    }

    const accept = request.headers.get("accept") ?? "";
    const ip = clientIp(request);
    if (!accept.includes("application/x-ndjson")) {
      const result = await runPrediction(url, ip, undefined, locale);
      return Response.json(withDownload(result), {
        status: result.error ? statusFor(result.error.code) : 200,
        headers: { "cache-control": "no-store" },
      });
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (event: PredictEvent) => {
          if (controller.desiredSize === null) return;
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        };
        try {
          const result = await runPrediction(
            url,
            ip,
            (step, message) => {
              send({ type: "step", step, message });
            },
            locale,
          );
          send({ type: "result", payload: withDownload(result) });
        } catch (error) {
          console.error("[predict] stream failed", error);
          send({
            type: "result",
            payload: empty(url, "PREDICT_INTERNAL", locale),
          });
        } finally {
          if (controller.desiredSize !== null) controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "content-type": "application/x-ndjson; charset=utf-8",
        "x-accel-buffering": "no",
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      },
    });
  } catch (error) {
    console.error("[predict] unhandled error", error);
    return Response.json(empty("", "PREDICT_INTERNAL", locale), {
      status: 500,
      headers: { "cache-control": "no-store" },
    });
  }
}

function statusFor(code: string): number {
  if (code === "INVALID_URL" || code === "SSRF_BLOCKED") return 400;
  if (code === "RATE_LIMITED") return 429;
  if (code === "AI_UNAVAILABLE") return 503;
  if (code === "PREDICT_INTERNAL") return 500;
  if (code === "LLM_UPSTREAM" || code === "LLM_RESPONSE_INVALID") return 502;
  return 422;
}
