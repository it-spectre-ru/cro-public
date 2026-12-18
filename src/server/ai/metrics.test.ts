import assert from "node:assert/strict";
import test from "node:test";
import { collect } from "./client-metrics.server.ts";
import { AuditTrace } from "../metrics.server.ts";

test("client ingestion rejects revenue, arbitrary payloads, and identifiers outside the schema", async (t) => {
  const post = (body: unknown) =>
    collect(
      new Request("https://example.org", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
    );
  const event = { event: "analysis_started", attempt_id: crypto.randomUUID(), niche: "tech" };
  const log = t.mock.method(console, "info", () => {});
  process.env.VITE_AUDIT_METRICS = "false";
  assert.equal((await post(event)).status, 404);
  process.env.VITE_AUDIT_METRICS = "true";
  for (const body of [
    { ...event, event: "payment_succeeded" },
    { ...event, event: "report_unlocked" },
    { ...event, niche: "email@example.org" },
    { ...event, source: "server" },
    { ...event, url: "https://example.org" },
    { event: "pdf_requested", trace_id: crypto.randomUUID() },
  ])
    assert.equal((await post(body)).status, 400);
  assert.equal((await post("a".repeat(1025))).status, 400);
  assert.equal(log.mock.callCount(), 0);
  assert.equal((await post(event)).status, 204);
  assert.equal(JSON.parse(log.mock.calls[0].arguments[0]).source, "client");
});

test("retries have a common trace and failed stages are timed without leaking errors", async (t) => {
  process.env.VITE_AUDIT_METRICS = "true";
  const logs: string[] = [];
  t.mock.method(console, "info", (line: string) => logs.push(line));
  const trace = new AuditTrace();
  await assert.rejects(
    trace.measure("llm", async () => {
      throw Error("secret");
    }),
  );
  await trace.measure("llm", async () => 1);
  assert.equal(logs.length, 2);
  assert.ok(!logs.join("").includes(trace.auditId));
  assert.ok(!logs.join("").includes("secret"));
  const events = logs.map((line) => JSON.parse(line));
  assert.deepEqual(
    events.map((e) => e.ok),
    [false, true],
  );
  assert.ok(events.every((e) => e.trace_id === trace.trace_id));
  assert.equal(trace.durations.llm, events[0].ms + events[1].ms);
});
