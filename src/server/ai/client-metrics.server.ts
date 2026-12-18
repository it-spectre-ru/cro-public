import { smallJson } from "../small-json.server.ts";
import { z } from "zod";
import { nicheSlugs } from "../../features/audit/nicheSlugs.ts";
import { metricsEnabled, record } from "../metrics.server.ts";

const attempt_id = z.uuid();
const trace_id = z.string().regex(/^[0-9a-f]{32}$/);
const niche = z.enum([...nicheSlugs, "none"]);
const ms = z.number().nonnegative().finite();
const clientEvent = z.discriminatedUnion("event", [
  z.strictObject({ event: z.literal("analysis_started"), attempt_id, niche }),
  z.strictObject({
    event: z.literal("first_numbers_shown"),
    attempt_id,
    trace_id,
    niche,
    ttv_ms: ms,
    fetch_ms: ms,
    html_cache_hit: z.boolean(),
    forecast_cache_hit: z.boolean(),
    local: z.boolean(),
  }),
  z.strictObject({ event: z.literal("preview_shown"), attempt_id, trace_id }),
  z.strictObject({ event: z.enum(["checkout_started", "pdf_requested"]), trace_id }),
]);

export async function collect(request: Request) {
  if (!metricsEnabled()) return new Response(null, { status: 404 });
  const parsed = clientEvent.safeParse(await smallJson(request, 1024));
  if (!parsed.success) return new Response(null, { status: 400 });
  const { event, ...fields } = parsed.data;
  record(event, fields, "client");
  return new Response(null, { status: 204 });
}
