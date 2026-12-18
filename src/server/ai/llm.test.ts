import { FORECAST_SCHEMA } from "./prompts/forecast-schema.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { extractFeatures } from "../scraping/extract.server.ts";
import { forecastConversion, LlmError, validCopy } from "./llm.server.ts";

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

test("keeps measured screens private, validates copy and ranks fixes before export", async (t) => {
  const previous = process.env.XAI_API_KEY;
  process.env.XAI_API_KEY = "fixture";
  t.after(() => {
    if (previous === undefined) delete process.env.XAI_API_KEY;
    else process.env.XAI_API_KEY = previous;
  });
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
  const screens = (["desktop", "mobile"] as const).map((device) => ({
    device,
    width: device === "mobile" ? 390 : 1440,
    height: 844,
    jpeg: "fixture",
    lcpMs: device === "desktop" ? 1300 : null,
    cls: 0,
    regions: [{ text: "Book", x: 0, y: 0, width: 0.1, height: 0.1 }],
  }));
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (_input: unknown, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    assert.deepEqual(body.response_format, {
      type: "json_schema",
      json_schema: { name: "traffic_audit", strict: true, schema: FORECAST_SCHEMA },
    });
    const content = body.messages[1].content;
    if (calls < 2) {
      assert.equal(content.length, 3);
      assert.match(content[0].text, /"lcpMs":1300/);
      assert.equal(content[1].image_url.url, "data:image/jpeg;base64,fixture");
    } else assert.equal(typeof content, "string");
    const result = {
      internal_reasoning: ["a", "b", "c", "d"],
      brief: {
        goal: "Join",
        finding: "Private finding",
        metric: "Signups per visit",
        segment: "none",
        blocks: ["Offer", "Proof", "Form"].map((title) => ({
          title,
          evidence: "Text",
          friction: "Risk",
          example: "Change",
        })),
      },

      summary: "Example forecast",
      variants: ["Trial", "Demo"].slice(0, ++calls === 1 ? 1 : 2).map((headline) => ({
        headline,
        subtitle: "See the product",
        cta: "Book",
        evidence: "Offer",
      })),
      desktop: { observation: "Visible", focus: 0 },
      mobile: { observation: "Below fold", focus: 42 },
      comparison: "Compare",
      fixes: ["low", "high", "high"].map((impact, i) => ({
        impact,
        effort: ["medium", "high", "low"][i],
        evidence: "Evidence",
        change: "Fix " + i,
        pattern: "Example",
        owner: "Designer",
        check: "Measure",
      })),
    };
    return Response.json({ choices: [{ message: { content: JSON.stringify(result) } }] });
  });
  const forecast = await forecastConversion(features, "en", screens);
  assert.equal(calls, 2);
  assert.deepEqual(
    forecast.gated.fixes.map((f) => f.change),
    ["Fix 2", "Fix 1", "Fix 0"],
  );
  assert.equal(forecast.gated.extended?.brief?.blocks.length, 3);
  assert.equal(forecast.gated.extended?.variants.length, 2);
  assert.deepEqual(
    forecast.gated.extended?.screens.map((s) => s.focus),
    [0, -1],
  );
  assert.equal(forecast.gated.extended?.screens[1]?.lcpMs, null);
  assert.doesNotMatch(
    JSON.stringify(forecast.public_report),
    /fixture|Private finding|Compare|Fix 2/,
  );
  const fallback = await forecastConversion(features, "ru");
  assert.deepEqual(fallback.gated.extended?.screens, []);
  assert.equal(fallback.gated.extended?.comparison, "");
});

test("rejects mixed-language and percentage claims in English copy", () => {
  assert.equal(validCopy("Try the demo", "en"), true);
  assert.equal(validCopy("Try демо", "en"), false);
  assert.equal(validCopy("Grow by 40%", "en"), false);
});

test("every forecast object is closed and requires all declared fields", () => {
  function check(schema: Record<string, unknown>): void {
    if (schema.type === "array") return check(schema.items as Record<string, unknown>);
    if (schema.type !== "object") return;
    const fields = schema.properties as Record<string, Record<string, unknown>>;
    assert.equal(schema.additionalProperties, false);
    assert.deepEqual(new Set(schema.required as string[]), new Set(Object.keys(fields)));
    for (const child of Object.values(fields)) check(child);
  }
  check(FORECAST_SCHEMA);
  assert.deepEqual(FORECAST_SCHEMA.properties.zones.items.properties.id.enum, [
    "hero",
    "trust",
    "cta",
    "tech",
  ]);
  assert.ok(FORECAST_SCHEMA.properties.brief.properties.segment.enum.includes("none"));
});
