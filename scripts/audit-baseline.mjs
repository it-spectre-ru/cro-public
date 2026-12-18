import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";

function distribution(values) {
  values.sort((a, b) => a - b);
  const percentile = (q) => values[Math.ceil(values.length * q) - 1] ?? null;
  return { n: values.length, p50_ms: percentile(0.5), p95_ms: percentile(0.95) };
}

const ratio = (count, total) => (total ? count / total : null);

// Aggregate an exported time window. Delivery order is not reliable for keepalive requests.
export function summarize(events) {
  const starts = new Set();
  const numbers = new Map();
  const previews = new Map();
  const checkouts = new Set();
  const payments = new Map();
  const reminders = new Map();
  const deliveries = {};
  const stages = new Map();
  const predictions = new Map();
  for (const e of events) {
    if (e.source === "client") {
      if (e.event === "analysis_started") starts.add(e.attempt_id);
      if (e.event === "first_numbers_shown") numbers.set(e.attempt_id, e);
      if (e.event === "preview_shown") previews.set(e.attempt_id, e.trace_id);
      if (e.event === "checkout_started") checkouts.add(e.trace_id);
    }
    if (e.source !== "server") continue;
    if (e.event === "prediction_finished" && !e.error && !e.shared_trace_id)
      predictions.set(e.trace_id, e);
    if (e.event === "pipeline_stage" && e.ok) {
      if (!stages.has(e.stage)) stages.set(e.stage, []);
      stages.get(e.stage).push(e.ms);
    }
    if (e.event === "payment_succeeded") payments.set(e.trace_id, e.paid_ms);
    if (e.event === "reminder_sent")
      reminders.set(e.trace_id, Math.min(reminders.get(e.trace_id) ?? Infinity, e.at));
    if (["report_delivered", "reminder_sent", "reminder_cancelled"].includes(e.event)) {
      const key = e.event + "/" + e.channel;
      deliveries[key] = (deliveries[key] ?? 0) + 1;
    }
  }
  const groups = new Map();
  const samples = [];
  for (const [id, e] of numbers) {
    if (!starts.has(id)) continue;
    samples.push(e.ttv_ms);
    const key = [
      e.niche,
      e.local ? "browser" : "server",
      e.html_cache_hit,
      e.forecast_cache_hit,
    ].join("/");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(e.ttv_ms);
  }
  const viewed = [...previews].filter(([id]) => starts.has(id)).map(([, trace]) => trace);
  // A local example can show the same audit multiple times. Count its payment only once.
  const unique = [...new Set(viewed)];
  const paid = unique.filter((id) => payments.has(id)).length;
  const after = [...payments].filter(([id, at]) => reminders.get(id) < at).length;
  const requests = [...predictions.values()];
  const html = requests.filter((e) => !e.forecast_cache_hit);
  return {
    funnel: {
      started: starts.size,
      preview: viewed.length,
      unique_previews: unique.length,
      checkout: unique.filter((id) => checkouts.has(id)).length,
      paid,
      preview_per_start: ratio(viewed.length, starts.size),
      paid_per_start: ratio(paid, starts.size),
      paid_per_unique_preview: ratio(paid, unique.length),
    },
    server_payments: payments.size,
    paid_after_reminder: after,
    share_after_reminder: ratio(after, payments.size),
    deliveries,
    html_hit_rate: ratio(html.filter((e) => e.html_cache_hit).length, html.length),
    forecast_hit_rate: ratio(requests.filter((e) => e.forecast_cache_hit).length, requests.length),
    ttv: distribution(samples),
    ttv_by_niche_origin_html_forecast: Object.fromEntries(
      [...groups].map(([key, v]) => [key, distribution(v)]),
    ),
    stages: Object.fromEntries([...stages].map(([key, v]) => [key, distribution(v)])),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const events = [];
  for await (const line of createInterface({ input: process.stdin })) {
    try {
      const e = JSON.parse(line);
      if (e?.source === "server" || e?.source === "client") events.push(e);
    } catch {
      /* unrelated log line */
    }
  }
  console.log(JSON.stringify(summarize(events), null, 2));
}
