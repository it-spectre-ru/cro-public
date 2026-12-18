import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { RATE_LIMIT } from "../constants.ts";

let calls = 0;
const saveAudit = mock.fn(async () => {});
mock.module("../reports/audits.server.ts", { namedExports: { saveAudit } });
mock.module("./analyze.server.ts", {
  namedExports: {
    empty: (input_url: string, code: string) => ({ input_url, report_id: null, error: { code } }),
    async analyze(input_url: string, locale: string) {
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
    [url, url + "/#top"].map((u) => runPrediction(u, "one", undefined, "ru")),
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
