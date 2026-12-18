import test from "node:test";
import assert from "node:assert/strict";
import { summarize } from "./audit-baseline.mjs";

test("funnel deduplicates attempts, preserves unmatched payments and compares actual payment time", () => {
  const client = { source: "client", trace_id: "a", attempt_id: "1" };
  const payment = { source: "server", trace_id: "a", event: "payment_succeeded", paid_ms: 10 };
  const report = summarize([
    payment,
    payment,
    { ...payment, trace_id: "b" },
    { ...payment, event: "reminder_sent", at: 5 },
    { ...payment, trace_id: "b", event: "reminder_sent", at: 11 },
    { ...client, event: "preview_shown" },
    { ...client, event: "first_numbers_shown", ttv_ms: 600 },
    { ...client, event: "analysis_started" },
    { ...client, event: "analysis_started" },
    { ...client, event: "analysis_started", attempt_id: "2" },
    { ...client, event: "payment_succeeded", trace_id: "c" },
  ]);
  assert.equal(report.funnel.paid_per_start, 0.5);
  assert.equal(report.server_payments, 2);
  assert.equal(report.share_after_reminder, 0.5);
  assert.deepEqual(report.ttv, { n: 1, p50_ms: 600, p95_ms: 600 });
  assert.equal(report.html_hit_rate, null);
});
