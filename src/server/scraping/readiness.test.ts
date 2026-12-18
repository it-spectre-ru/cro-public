import test from "node:test";
import assert from "node:assert/strict";
import { extractFeatures } from "./extract.server.ts";
import { detectTracking, readiness } from "./readiness.ts";
import type { Screen } from "../../lib/predict-types.ts";

const page = {
  requestedUrl: "https://example.org",
  finalUrl: "https://example.org",
  status: 200,
  htmlBytes: 500,
  ttfbMs: 100,
  downloadMs: 110,
  redirectCount: 0,
  html: `<html lang="en-US"><head><title>Acme</title><script>window.id="GTM-ABC123"</script></head><body><h1>Acme</h1><p>Trusted by companies</p><button>Get started</button><script>gtag('config','G-1234567890');fbq('init','123')</script></body></html>`,
};
const features = extractFeatures(page);
const screens: Screen[] = (["desktop", "mobile"] as const).map((device) => ({
  device,
  width: device === "mobile" ? 375 : 1920,
  height: 800,
  jpeg: "",
  lcpMs: 2499,
  cls: null,
  regions: [],
  fold: { cta: "Get started", top: 200, above: true, proof: true },
}));

test("reads head and body tags, distinguishes GTM from a conversion pixel", () => {
  assert.deepEqual(
    features.tracking_status.filter((t) => t.found).map((t) => t.name),
    ["GA4", "GTM", "Meta Pixel"],
  );
  assert.equal(
    detectTracking("<body>GTM</body>").some((t) => t.found),
    false,
  );
  const onlyGtm = detectTracking("GTM-ABC123");
  assert.equal(readiness({ ...features, tracking_status: onlyGtm }, screens).score, 80);
  assert.equal(
    detectTracking(
      "gtag.js GTM-123456 fbevents.js google_conversion_id snap.licdn.com analytics.tiktok.com static.hotjar.com https://metrics.domain.com",
    ).filter((t) => t.found).length,
    8,
  );
});
test("scores visible CTA on both screens and a strict mobile LCP threshold", () => {
  const audit = readiness(features, screens);
  assert.equal(audit.language, "en");
  assert.equal(audit.current.subtitle, "Trusted by companies");
  assert.equal(audit.score, 100);
  assert.equal(
    readiness(
      features,
      screens.map((s) => ({ ...s, lcpMs: 2500 })),
    ).score,
    80,
  );
  assert.equal(readiness(features, []).score, 60);
  assert.equal(readiness(features, []).checks.mobile, null);
  assert.equal(
    readiness(
      features,
      screens.map((s) => ({ ...s, fold: { ...s.fold!, above: s.device === "desktop" } })),
    ).score,
    80,
  );
});
