import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { RATE_LIMIT, CACHE_MS } from "../constants.ts";

let calls = 0;
const saveAudit = mock.fn(async () => {});
mock.module("../reports/audits.server.ts", { namedExports: { saveAudit } });
mock.module("./analyze.server.ts", {
  namedExports: {
    async analyze(
      input_url: string,
      locale: string,
      progress: (step: number, message: string) => void,
    ) {
      progress(1, "start");
      await new Promise((resolve) => setImmediate(resolve));
      progress(2, "review");
      progress(3, "finish");
      calls++;
      return {
        response: { input_url, public_report: { locale }, error: null },
        gated: { extended: { screens: [{}, {}] } },
      };
    },
  },
});
const { runPrediction } = await import("./pipeline.server.ts");
const url = "https://1.1.1.1/shop";

test("rejects local and invalid URLs before analysis or storage", async () => {
  assert.equal((await runPrediction("https://127.0.0.1", "bad")).error?.code, "SSRF_BLOCKED");
  assert.equal((await runPrediction("bad", "bad")).error?.code, "INVALID_URL");
  assert.equal(calls, 0);
  assert.equal(saveAudit.mock.callCount(), 0);
});

test("reuses analysis, preserves locale boundaries and stores separate report IDs", async () => {
  const results = await Promise.all(
    [url, "https://1.1.1.1:443/shop"].map((u) => runPrediction(u, "one", undefined, "ru")),
  );
  assert.equal(calls, 1);
  assert.ok(results[0].report_id);
  assert.notEqual(results[0].report_id, results[1].report_id);
  const steps: number[] = [];
  await runPrediction(url, "one", (step) => steps.push(step), "ru");
  assert.deepEqual(steps, [1, 2, 3]);
  assert.equal(calls, 1);
  await runPrediction(url, "one", undefined, "en");
  assert.equal(calls, 2);
  assert.equal(saveAudit.mock.callCount(), 4);
});

test("distinct paths and hash routes never share pending or cached analyses", async () => {
  const before = calls;
  const base = url + "-routes";
  const urls = [base, base + "/", base + "/#/pricing", base + "/#/contacts"];
  const run = (target: string) => runPrediction(target, "routes");
  await Promise.all(urls.map(run));
  assert.equal(calls, before + urls.length);
  for (const target of urls) assert.ok((await run(target)).report_id);
  assert.equal(calls, before + urls.length);
});

test("failed persistence never returns an unbacked report ID", async (t) => {
  t.mock.method(console, "error", () => {});
  saveAudit.mock.mockImplementationOnce(async () => {
    throw new Error("offline");
  });
  const result = await runPrediction(url, "two");
  assert.equal(result.error?.code, "PREDICT_INTERNAL");
  assert.equal(result.report_id, null);
});

test("even cache hits count towards the per-IP limit", async () => {
  for (let i = 0; i < RATE_LIMIT; i++) assert.ok((await runPrediction(url, "three")).report_id);
  assert.equal((await runPrediction(url, "three")).error?.code, "RATE_LIMITED");
  assert.ok((await runPrediction(url, "four")).report_id);
});

test("late subscribers get previous and live progress even when another client disconnects", async () => {
  const seen: number[] = [];
  const first = runPrediction(url + "-progress", "p1", () => {
    throw new Error("closed");
  });
  const second = runPrediction(url + "-progress", "p2", (step) => seen.push(step));
  const [a, b] = await Promise.all([first, second]);
  assert.deepEqual(seen, [1, 2, 3]);
  assert.ok(a.report_id && b.report_id);
});
test("expired analyses and rate windows are not reused", async (t) => {
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  const before = calls;
  const run = () => runPrediction(url + "-expiry", "expiry");
  for (let i = 0; i < RATE_LIMIT; i++) await run();
  assert.equal((await run()).error?.code, "RATE_LIMITED");
  now += CACHE_MS + 1;
  assert.ok((await run()).report_id);
  assert.equal(calls, before + 2);
});
test("private addresses return a localized error code", async () => {
  const result = await runPrediction("https://127.0.0.1", "local", undefined, "en");
  assert.equal(result.error?.code, "SSRF_BLOCKED");
  assert.match(result.error?.message ?? "", /Private addresses/);
});
