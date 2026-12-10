import assert from "node:assert/strict";
import test from "node:test";
import { extractFeatures, signalsFromFeatures } from "./extract.server.ts";
import type { PageCapture } from "./scrape.server.ts";

const html = `<!doctype html><html lang="ru"><head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Демо сервис</title>
</head><body>
<section class="hero">
  <h1>8 из 50 компаний Fortune уже внутри</h1>
  <p>Платформа для команд, которым нужен короткий цикл.</p>
  <a href="/trial">Start free trial</a>
  <img alt="Скриншот продукта с пометками">
</section>
<form>
  <label for="email">Почта</label>
  <input id="email" type="email" placeholder="Почта">
  <button>Получить демо</button>
</form>
<footer>ООО Пример, +7 495 000 00 00</footer>
<script src="https://code.jivosite.com/widget.js"></script>
</body></html>`;

function page(): PageCapture {
  return {
    requestedUrl: "https://example.com",
    finalUrl: "https://example.com/ru",
    redirectCount: 1,
    status: 200,
    ttfbMs: 180,
    downloadMs: 420,
    htmlBytes: html.length,
    html,
  };
}

test("extracts hero, form and trust hints", () => {
  const features = extractFeatures(page());
  assert.equal(features.viewport_present, true);
  assert.equal(features.hero.has_h1, true);
  assert.equal(features.hero.has_cta, true);
  assert.ok(features.forms[0] && features.forms[0].fields >= 1);
  assert.equal(features.trust.has_phone, true);
  assert.equal(features.trust.has_legal_entity, true);
  assert.ok(features.chat_widget_hints.includes("Jivo"));
  assert.equal(features.thin_html, false);
  const signals = signalsFromFeatures(features);
  assert.equal(signals.redirected, true);
  assert.equal(signals.cta_above_fold, true);
});
