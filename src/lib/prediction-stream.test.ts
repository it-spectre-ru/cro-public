import assert from "node:assert/strict";
import { test } from "node:test";
import { readPrediction } from "./prediction-stream.ts";

function streamed(body: BodyInit) {
  return new Response(body, { headers: { "content-type": "application/x-ndjson; charset=utf-8" } });
}

test("reports stages before completion and decodes fragmented UTF-8 without a final newline", async () => {
  const stages: number[] = [];
  const payload = {
    input_url: "https://example.org",
    report_id: null,
    error: null,
    public_report: {
      category_label: "Shop",
      summary: "Готово",
      band: "medium",
      paywall_hook: "",
      zones: [],
    },
  };
  const bytes = new TextEncoder().encode(JSON.stringify({ type: "result", payload }));
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(
        new TextEncoder().encode('{"type":"step","step":1}\n{"type":"step","step":'),
      );
      controller.enqueue(new TextEncoder().encode('2}\r\n\n{"type":"step","step":3}\n'));
      setImmediate(() => {
        if (stages.length !== 3) return controller.error(new Error("Late progress"));
        for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
        controller.close();
      });
    },
  });
  assert.deepEqual(await readPrediction(streamed(stream), (step) => stages.push(step)), payload);
  assert.deepEqual(stages, [1, 2, 3]);
});

test("rejects incomplete or invalid responses", async () => {
  for (const response of [
    streamed('{"type":"step","step":1}\n'),
    streamed("{"),
    new Response("Oops"),
  ]) {
    await assert.rejects(readPrediction(response, () => {}));
  }
});

test("preserves server errors in JSON and streamed results", async () => {
  const payload = { public_report: null, error: { code: "RATE_LIMITED" } };
  for (const response of [
    Response.json(payload, { status: 429 }),
    streamed(JSON.stringify({ type: "result", payload }) + "\n"),
  ]) {
    assert.deepEqual(await readPrediction(response, () => assert.fail()), payload);
  }
});

test("rejects malformed prediction payloads in JSON and NDJSON", async () => {
  for (const payload of [
    {},
    { public_report: null, error: { code: "" } },
    { input_url: "https://example.org", public_report: { summary: "Incomplete" } },
    {
      input_url: "https://example.org",
      public_report: { category_label: "Shop", summary: "Incomplete", zones: [null] },
    },
  ]) {
    for (const response of [
      Response.json(payload),
      streamed(JSON.stringify({ type: "result", payload })),
    ]) {
      await assert.rejects(
        readPrediction(response, () => assert.fail()),
        /Invalid prediction/,
      );
    }
  }
});
