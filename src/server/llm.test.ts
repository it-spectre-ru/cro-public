import assert from "node:assert/strict";
import test from "node:test";
import { extractFeatures } from "./extract.server.ts";
import { forecastConversion, LlmError } from "./llm.server.ts";

test("distinguishes xAI key rejection from other HTTP 400 errors without retrying", async (t) => {
  const previousKey = process.env.XAI_API_KEY;
  t.after(() => {
    if (previousKey === undefined) delete process.env.XAI_API_KEY;
    else process.env.XAI_API_KEY = previousKey;
  });
  process.env.XAI_API_KEY = "test";
  const features = extractFeatures({
    requestedUrl: "https://example.com/",
    finalUrl: "https://example.com/",
    redirectCount: 0,
    status: 200,
    ttfbMs: 120,
    downloadMs: 180,
    htmlBytes: 100,
    html: "<body>Example</body>",
  });
  t.mock.method(console, "error", () => {});
  const request = t.mock.method(globalThis, "fetch", async () =>
    Response.json(
      { code: "invalid-argument", error: "Incorrect API key provided." },
      { status: 400 },
    ),
  );
  await assert.rejects(forecastConversion(features), (error) => {
    assert.ok(error instanceof LlmError);
    assert.equal(error.code, "AI_UNAVAILABLE");
    assert.doesNotMatch(error.message, /повторите|попробуйте ещё раз/i);
    return true;
  });
  assert.equal(request.mock.callCount(), 1);
  request.mock.mockImplementation(async () =>
    Response.json({ code: "invalid-argument", error: "Invalid parameter." }, { status: 400 }),
  );
  await assert.rejects(forecastConversion(features), { code: "LLM_UPSTREAM" });
  assert.equal(request.mock.callCount(), 2);
});
