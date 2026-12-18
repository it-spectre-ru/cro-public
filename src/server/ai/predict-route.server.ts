import { resolveLocale } from "../../i18n/locale.ts";
import type { PredictEvent, PredictResponse } from "@/lib/predict-types";
import { STEP_MESSAGES } from "../constants.ts";
import { runPrediction } from "./pipeline.server.ts";
import { freeReportDownloads, reportDownloadUrl } from "../reports/report-access.server.ts";

function withDownload(result: PredictResponse): PredictResponse {
  return {
    ...result,
    download_url: result.report_id && freeReportDownloads() ? reportDownloadUrl(result.report_id) : null,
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
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json(
        {
          input_url: "",
          report_id: null,
          public_report: null,
          error: { code: "INVALID_JSON", message: "Тело запроса должно быть JSON с полем url." },
        } satisfies PredictResponse,
        { status: 400 },
      );
    }

    const url = readUrl(body);
    if (!url?.trim()) {
      return Response.json(
        {
          input_url: "",
          report_id: null,
          public_report: null,
          error: { code: "INVALID_URL", message: "Нужен полный адрес с протоколом https://" },
        } satisfies PredictResponse,
        { status: 400 },
      );
    }

    const locale = resolveLocale((body as { lang?: unknown }).lang);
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
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        };
        try {
          const result = await runPrediction(url, ip, (step, message) => {
            send({ type: "step", step, message });
          }, locale);
          if (!controller.desiredSize && controller.desiredSize !== 0) {
            /* closed */
          }
          send({ type: "result", payload: withDownload(result) });
        } catch (error) {
          console.error("[predict] stream failed", error);
          send({
            type: "result",
            payload: {
              input_url: url,
              report_id: null,
              public_report: null,
              error: { code: "TARGET_SITE_UNREACHABLE", message: "Не удалось завершить проверку." },
            },
          });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "content-type": "application/x-ndjson; charset=utf-8",
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      },
    });
  } catch (error) {
    console.error("[predict] unhandled error", error);
    const detail = error instanceof Error ? error.message : String(error);
    return Response.json(
      {
        input_url: "",
        report_id: null,
        public_report: null,
        error: {
          code: "PREDICT_INTERNAL",
          message: `Внутренняя ошибка сервиса прогноза: ${detail.slice(0, 180)}`,
        },
      } satisfies PredictResponse,
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}

export const stepCopy = STEP_MESSAGES;

function statusFor(code: string): number {
  if (code === "INVALID_URL" || code === "SSRF_BLOCKED") return 400;
  if (code === "RATE_LIMITED") return 429;
  if (code === "AI_UNAVAILABLE") return 503;
  if (code === "PREDICT_INTERNAL") return 500;
  if (code === "LLM_UPSTREAM" || code === "LLM_RESPONSE_INVALID") return 502;
  return 422;
}
