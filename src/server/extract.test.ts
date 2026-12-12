import assert from "node:assert/strict";
import test from "node:test";
import { extractFeatures, findNoscriptRedirect, signalsFromFeatures } from "./extract.server.ts";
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

test("uses a same-origin noscript refresh only when the page has too little visible text", () => {
  const current = new URL("https://example.com/learn/");
  const refresh = `<noscript><meta http-equiv="Refresh" content="0; URL='../nojs/splash?lang=ru&amp;v=1'"></noscript>`;
  const shell = `<body>${refresh}<div id="root"></div><script>${"x".repeat(100)}</script></body>`;
  assert.equal(
    findNoscriptRedirect(shell, current)?.href,
    "https://example.com/nojs/splash?lang=ru&v=1",
  );
  assert.equal(findNoscriptRedirect(`<body>${refresh}${"x".repeat(80)}</body>`, current), null);
  assert.equal(extractFeatures({ ...page(), html: shell }).thin_html, true);
});

test("ignores delayed, cross-origin and self redirects, and refreshes outside noscript", () => {
  const current = new URL("https://example.com/");
  for (const content of [
    "1; url=/other",
    "0; url=//other.example.com/",
    "0; url=http://example.com/",
    "0; url=https://example.com:8443/",
    "0; url=https://name@example.com/other",
    "0; url=/#intro",
    "0; url=https://[",
  ]) {
    const markup = `<noscript><meta http-equiv="refresh" content="${content}"></noscript>`;
    assert.equal(findNoscriptRedirect(markup, current), null, content);
  }
  assert.equal(
    findNoscriptRedirect('<meta http-equiv="refresh" content="0; url=/other">', current),
    null,
  );
});
