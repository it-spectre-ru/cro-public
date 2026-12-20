import { makeSnapshot, AuditSnapshotSchema } from "./snapshot.ts";
import { reportV2Enabled } from "./version.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { assess, speed, type Vision } from "./assessment.ts";
import { geoFor, profile, trackingProfile } from "./profiles.ts";
import { availableActions, validateCopy, sameAction, type ReportCopy } from "./report-copy.ts";
import { signalNames } from "../scraping/signals.ts";
import { extractFeatures } from "../scraping/extract.server.ts";
import { structuredForecast } from "../ai/llm.server.ts";
import type { Screen } from "../../lib/predict-types.ts";

const h1 = "Фрески по размерам стены";
const subheadline = "Для вашего интерьера. Макет за два дня";
const f = extractFeatures({
  requestedUrl: "https://art-fresco.ru/",
  finalUrl: "https://art-fresco.ru/",
  status: 200,
  htmlBytes: 500,
  ttfbMs: 100,
  downloadMs: 110,
  redirectCount: 0,
  html: `<html lang="ru"><title>Фрески на заказ</title><body><header><button>Заказать звонок</button></header><main><section class="hero"><h1>${h1}</h1><p>${subheadline}</p><button>Смотреть каталог</button><button>Получить консультацию</button></section></main></body></html>`,
});
const heroCtas = ["Смотреть каталог", "Получить консультацию"];
const headerCtas = ["Заказать звонок"];
const screens: Screen[] = (["desktop", "mobile"] as const).map((device) => ({
  device,
  width: device === "mobile" ? 375 : 1920,
  height: device === "mobile" ? 812 : 1080,
  jpeg: "fixture",
  regions: [],
  lcpMs: 2300,
  cls: null,
  observationData: {
    header: { ctas: headerCtas, phone: false },
    hero: { h1, subheadline, text: h1 + " " + subheadline, ctas: heroCtas },
    cookieBanner: { visible: device === "mobile", buttons: ["Принять"] },
    coverage: device === "mobile" ? 0.24 : 0,
    signals: [],
    afterConsent: [],
    consentClicked: false,
  },
}));
const facts = {
  h1Visible: true,
  heroCtas,
  headerCtas,
  primaryClear: true,
  trust: [],
  indirectTrust: [],
  coverage: 0,
};
const vision: Vision = {
  businessModel: "custom_production",
  geoProfile: "RU_CIS",
  guestCheckout: false,
  offerClarityGrade: "strong",
  product: "Фрески",
  benefit: "Для вашего интерьера",
  specifics: "Макет за два дня",
  desktop: { ...facts, trust: ["5.0 Яндекс Карты"] },
  mobile: facts,
};
const audit = assess(f, screens, vision, [], "ru");
const copy: ReportCopy = {
  category: "Фрески на заказ",
  goal: "Получить запрос расчёта",
  segment: "none",
  variants: [
    {
      headline: "Фрески под размер вашей стены",
      subtitle: "Выберите рисунок и узнайте стоимость по размерам стены",
      cta: "Рассчитать по размерам",
      evidence: h1,
    },
    {
      headline: "Примерьте фреску к интерьеру",
      subtitle: "Получите макет для вашей стены",
      cta: "Получить макет",
      evidence: subheadline,
    },
  ],
  experiments: [
    {
      issue: "tracking",
      hypothesis: "Сверить событие запроса расчёта с реальными обращениями",
      effort: "medium",
    },
    { issue: "trust", hypothesis: "Показать рейтинг Яндекс Карт на телефоне", effort: "low" },
    { issue: "cta", hypothesis: "Уменьшить высоту баннера cookies на телефоне", effort: "low" },
    {
      issue: "mobile",
      hypothesis: "Проверить LCP при приоритетной загрузке главного изображения",
      effort: "medium",
    },
  ],
};
test("custom production uses the same desktop proof and visible CTA evidence across the report", () => {
  assert.deepEqual(
    Object.values(audit.criteria).map((c) => c.score),
    [20, 13, 13, 13, 6],
  );
  assert.equal(audit.score, 65);
  assert.equal(audit.cap, "");
  assert.match(audit.criteria.trust.evidence[0], /5.0 Яндекс Карты/);
  assert.equal(audit.hero.existingHeroCtas.includes("Заказать звонок"), false);
  assert.equal(audit.devices[1].coverage, 0.24);
  assert.equal(
    audit.tags.some((t) => t.name === "Meta Pixel"),
    false,
  );
  assert.deepEqual(validateCopy(audit, copy), copy);
});
test("zero tracking caps a perfect technical result and consent can expose regional tags", () => {
  const both = structuredClone(screens);
  for (const s of both) {
    s.lcpMs = 1800;
    s.observationData!.coverage = 0;
    s.observationData!.cookieBanner.visible = false;
  }
  const good = { ...vision, mobile: vision.desktop };
  const a = assess(f, both, good, ["Meta Pixel", "Google Ads"], "ru");
  assert.equal(a.score, 65);
  assert.match(a.cap, /65\/100/);
  both[1].observationData!.afterConsent = signalNames(
    "mc.yandex.ru GTM-12345 top-fwz1.mail.ru roistat.com",
  );
  const result = assess(f, both, good, [], "ru");
  assert.equal(result.score, 100);
  assert.equal(result.cap, "");
  both[1].observationData!.coverage = 0.15;
  assert.equal(assess(f, both, good, [], "ru").criteria.cta.score, 20);
});
test("thresholds, missing captures, header-only actions and indirect proof", () => {
  assert.deepEqual(
    [null, 0, 1999, 2000, 2499, 2500, 4000, 4001].map(speed),
    [0, 0, 20, 13, 13, 13, 6, 0],
  );
  assert.equal(assess(f, [], vision, [], "ru").score, 0);
  const d = { ...facts, heroCtas: [], indirectTrust: ["Доставка"] };
  const a = assess(f, screens, { ...vision, desktop: d, mobile: d }, [], "ru");
  assert.equal(a.criteria.trust.score, 6);
  assert.equal(a.criteria.cta.score, 6);
});
test("rejects repeated actions, mismatched promises, cross-profile words and unsupported hypotheses", () => {
  for (const bad of ["Смотреть каталог", "Перейти в каталог", "Обсудить с менеджером"]) {
    const c = structuredClone(copy);
    c.variants[0].cta = bad;
    assert.throws(() => validateCopy(audit, c), /Existing CTA/);
  }
  assert.equal(sameAction("Узнайте цену", "Рассчитать стоимость"), true);
  for (const change of [
    (c: ReportCopy) => (c.variants[1].cta = "Заказать образец"),
    (c: ReportCopy) => (c.goal = "Получить SQL"),
    (c: ReportCopy) => (c.goal = "Перейти к регистрации"),
    (c: ReportCopy) => (c.experiments[0].issue = "offer"),
    (c: ReportCopy) => (c.experiments[0].hypothesis = "Сократить лишние поля формы"),
    (c: ReportCopy) => c.experiments.pop(),
  ]) {
    const c = structuredClone(copy);
    change(c);
    assert.throws(() => validateCopy(audit, c));
  }
  const inconsistent = structuredClone(audit);
  inconsistent.criteria.trust.evidence = [];
  assert.throws(() => validateCopy(inconsistent, copy), /Missing evidence/);
});
test("regional and business profiles are scoped", () => {
  for (const s of [
    "Москва ₽",
    "Москва 8-800",
    "Москва +7 495",
    "Москва и Санкт-Петербург yandex.ru/maps",
  ])
    assert.equal(geoFor("https://a.com", s, []), "RU_CIS");
  assert.equal(geoFor("https://a.com", "Москва", []), "GLOBAL");
  assert.equal(geoFor("https://a.com", "Shop ₽", []), "GLOBAL");
  assert.equal(geoFor("https://пример.рф", "", []), "RU_CIS");
  assert.equal(geoFor("https://a.com", "Shop", []), "GLOBAL");
  assert.ok(!trackingProfile("GLOBAL", "local_services").rows.includes("LinkedIn"));
  assert.ok(trackingProfile("GLOBAL", "b2b_services").rows.includes("LinkedIn"));
  assert.ok(trackingProfile("GLOBAL", "b2b_saas").rows.includes("LinkedIn"));
  assert.ok(trackingProfile("GLOBAL", "ecommerce").rows.includes("TikTok"));
  assert.ok(profile("ecommerce", "ru", "ru", true).forbidden.includes("регистрац"));
});
test("Vision receives both screenshots, copy sees a locked snapshot, a bad CTA gets one retry", async (t) => {
  const old = process.env.XAI_API_KEY;
  process.env.XAI_API_KEY = "fixture";
  t.after(() => {
    if (old === undefined) delete process.env.XAI_API_KEY;
    else process.env.XAI_API_KEY = old;
  });
  const invalid = structuredClone(copy);
  invalid.variants[0].cta = "Смотреть каталог";
  const revision = structuredClone(copy);
  revision.experiments[0].hypothesis = "Проверить поля формы";
  const requests: {
    messages: { content: string }[];
    response_format: {
      json_schema: {
        name: string;
        schema: {
          properties: Record<string, { items: { properties: Record<string, { enum: string[] }> } }>;
        };
      };
    };
  }[] = [];
  t.mock.method(globalThis, "fetch", async (_url: unknown, init: RequestInit) => {
    requests.push(JSON.parse(String(init.body)));
    const content = JSON.stringify([vision, invalid, revision][requests.length - 1]);
    return Response.json({ choices: [{ message: { content } }] });
  });
  const result = await structuredForecast(f, "ru", screens, []);
  assert.equal(requests.length, 3);
  assert.deepEqual(JSON.parse(requests[2].messages[1].content).previous_draft, invalid);
  assert.equal(requests[0].messages[1].content.length, 3);
  assert.equal(requests[0].response_format.json_schema.name, "VisionFacts");
  assert.equal(requests[1].response_format.json_schema.name, "ReportCopySchema");
  const properties = requests[1].response_format.json_schema.schema.properties;
  assert.deepEqual(properties.variants.items.properties.cta.enum, availableActions(audit));
  assert.deepEqual(properties.experiments.items.properties.issue.enum, audit.verifiedIssues);
  assert.equal(JSON.parse(requests[1].messages[1].content).business_model, "custom_production");
  assert.equal(result.public_report.readiness_score, audit.score);
  assert.deepEqual(result.gated?.extended?.snapshot, makeSnapshot(audit, copy));
  assert.equal(result.gated?.extended?.snapshot?.generatedCopy.experiments.length, 4);
});
test("GLOBAL uses only applicable ad networks and requires advanced evidence for 20", () => {
  const site = {
    ...f,
    title: "Software",
    final_url: "https://example.com",
    text_excerpt: "Software",
    language: "en",
  };
  const enScreens = screens.map((s) => ({ ...s, observationData: undefined }));
  const globalFacts: Vision = { ...vision, geoProfile: "GLOBAL", businessModel: "b2b_saas" };
  const score = (names: string[]) =>
    assess(site, enScreens, globalFacts, names, "en").criteria.tracking.score;
  assert.equal(score([]), 0);
  assert.equal(score(["GA4"]), 6);
  assert.equal(score(["GA4", "TikTok"]), 6);
  assert.equal(score(["GA4", "LinkedIn"]), 13);
  assert.equal(score(["GA4", "GTM", "LinkedIn", "Server-side / CAPI"]), 20);
});
test("a header CTA and a consent button cannot be promoted to hero by Vision", () => {
  const fixture = structuredClone(screens);
  for (const s of fixture) {
    s.observationData!.hero.ctas = [];
    s.observationData!.cookieBanner.buttons = ["Принять"];
  }
  const device = { ...facts, heroCtas: ["Заказать звонок", "Принять"] };
  const a = assess(f, fixture, { ...vision, desktop: device, mobile: device }, [], "ru");
  assert.equal(a.criteria.cta.score, 6);
  assert.deepEqual(a.hero.existingHeroCtas, []);
});

test("HTML candidates remain in their own zones without browser captures", (t) => {
  const old = process.env.REPORT_V2;
  process.env.REPORT_V2 = "true";
  t.after(() => {
    if (old === undefined) delete process.env.REPORT_V2;
    else process.env.REPORT_V2 = old;
  });
  const page = extractFeatures({
    requestedUrl: f.requested_url,
    finalUrl: f.final_url,
    status: 200,
    htmlBytes: 500,
    ttfbMs: 100,
    downloadMs: 110,
    redirectCount: 0,
    html: '<body><header><button>Заказать звонок</button></header><main><section><h1>Фрески</h1><a>Смотреть каталог</a><div class="cookie">Cookies<button>Принять</button></div></section></main></body>',
  });
  assert.deepEqual(page.staticZones?.heroCtas, ["Смотреть каталог"]);
  assert.deepEqual(page.staticZones?.headerCtas, ["Заказать звонок"]);
  const a = assess(page, [], vision, [], "ru");
  assert.equal(a.criteria.cta.score, 0);
  assert.equal(a.criteria.tracking.score, 6);
});

test("Art-Fresco snapshot validates evidence, CTA, geography, consent and funnel", () => {
  const snapshot = makeSnapshot(audit, copy);
  assert.equal(snapshot.meta.tripwirePriceDisplay, "790 ₽");
  assert.deepEqual(
    snapshot.heroAndUx.heroCtasDesktop.map((v) => v.text),
    heroCtas,
  );
  assert.deepEqual(snapshot.heroAndUx.trustMarkersDesktop, ["5.0 Яндекс Карты"]);
  assert.deepEqual(snapshot.heroAndUx.trustMarkersMobile, []);
  assert.equal(snapshot.heroAndUx.mobileOverlapPct, 24);
  assert.ok(snapshot.tracking.signals.some((t) => t.label === "Яндекс.Директ"));
  for (const change of [
    (s: typeof snapshot) => s.heroAndUx.trustMarkersDesktop.pop(),
    (s: typeof snapshot) => (s.generatedCopy.heroVariants.coldTraffic.cta = "Заказать звонок"),
    (s: typeof snapshot) => (s.generatedCopy.experiments[0].linkedIssueId = "offer"),
    (s: typeof snapshot) => (s.generatedCopy.experiments[0].hypothesis = "Сократить поля формы"),
    (s: typeof snapshot) => (s.generatedCopy.verificationFunnelChain = "SAL"),
    (s: typeof snapshot) => (s.scoring.finalTotal = 80),
    (s: typeof snapshot) => (s.tracking.consentClicked = true),
  ]) {
    const s = structuredClone(snapshot);
    change(s);
    assert.equal(AuditSnapshotSchema.safeParse(s).success, false);
  }
  const clicked = structuredClone(screens);
  clicked[1].observationData!.consentClicked = true;
  const noTags = makeSnapshot(assess(f, clicked, vision, [], "ru"), copy);
  assert.equal(noTags.scoring.criteria[4].score, 0);
  assert.equal(noTags.scoring.capApplied, true);
  assert.equal(noTags.scoring.finalTotal, 59);
  assert.ok(
    signalNames("https://metrics.test.com/g/collect", "https://test.com").includes(
      "Server-side / CAPI",
    ),
  );
  assert.ok(
    !signalNames("https://other.com/g/collect", "https://test.com").includes("Server-side / CAPI"),
  );
});
test("two invalid copies retain only the assessment and mark manual review", async (t) => {
  const old = process.env.XAI_API_KEY;
  process.env.XAI_API_KEY = "fixture";
  t.after(() => {
    if (old === undefined) delete process.env.XAI_API_KEY;
    else process.env.XAI_API_KEY = old;
  });
  const log = t.mock.method(console, "error", () => {});
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      choices: [{ message: { content: JSON.stringify(calls++ === 0 ? vision : {}) } }],
    }),
  );
  const result = await structuredForecast(f, "ru", screens, []);
  assert.equal(result.gated, null);
  assert.equal(result.public_report.readiness_score, audit.score);
  assert.equal(result.public_report.zones.length, 4);
  assert.equal(result.public_report.paywall_hook, "");
  assert.equal(calls, 3);
  assert.equal(JSON.parse(log.mock.calls[0].arguments[0]).status, "pending_review");
});
test("v2 default and explicit rollback", (t) => {
  const old = process.env.REPORT_V2;
  t.after(() => {
    if (old === undefined) delete process.env.REPORT_V2;
    else process.env.REPORT_V2 = old;
  });
  delete process.env.REPORT_V2;
  assert.ok(reportV2Enabled());
  process.env.REPORT_V2 = "false";
  assert.equal(reportV2Enabled(), false);
});

test("SaaS snapshots download as seven-page PDFs in both languages", async (t) => {
  // Node's test runner does not implement Vite's inline font imports.
  const { registerHooks } = await import("node:module");
  const { readFileSync } = await import("node:fs");
  const hooks = registerHooks({
    load(url, context, next) {
      if (!url.endsWith(".ttf?inline")) return next(url, context);
      const data = readFileSync(new URL(url)).toString("base64");
      return {
        format: "module",
        shortCircuit: true,
        source: `export default "data:font/ttf;base64,${data}"`,
      };
    },
  });
  t.after(() => hooks.deregister());
  const { pdfDownload } = await import("../pdf/report.server.ts");
  const { PDFDocument } = await import("pdf-lib");
  for (const locale of ["ru", "en"] as const) {
    const site = {
      ...f,
      final_url: locale === "ru" ? "https://example.ru/" : "https://example.com/",
      language: locale,
    };
    const a = assess(site, screens, { ...vision, businessModel: "b2b_saas" }, [], locale);
    const draft = structuredClone(copy);
    draft.variants[0].cta = a.actions[0];
    draft.variants[1].cta = a.actions[1];
    draft.variants[1].subtitle = locale === "ru" ? "Запросите демо продукта" : "Request a demo";
    const snapshot = makeSnapshot(a, validateCopy(a, draft));
    const response = await pdfDownload(
      {
        locale,
        site: site.final_url,
        report: {
          readiness_score: a.score,
          action_items: [],
          anti_patterns: [],
          ready_copy_formulas: [],
          extended: {
            variants: draft.variants,
            screens: [],
            comparison: "",
            snapshot: JSON.parse(JSON.stringify(snapshot)),
          },
        },
      },
      "audit",
    );
    assert.equal(response.headers.get("content-type"), "application/pdf");
    assert.equal((await PDFDocument.load(await response.arrayBuffer())).getPageCount(), 7);
  }
});

test("store cards count before scrolling, page benefits are not proof of visibility", () => {
  const productScreens = structuredClone(screens);
  const empty = { ...facts, heroCtas: [], headerCtas: [], primaryClear: false, h1Visible: false };
  for (const screen of productScreens) {
    const data = screen.observationData!;
    data.header.ctas = [];
    data.coverage = 0;
    data.hero = { h1: "", subheadline: "", text: "", ctas: [], positions: [] };
    data.store = { search: true, cart: true, purchase: { text: "В корзину", yPx: 370 } };
  }
  const store = () =>
    assess(
      {
        ...f,
        text_excerpt:
          "Своя веломастерская. 20+ лет на рынке. Доставка по всей России. Гарантия производителя.",
      },
      productScreens,
      { ...vision, businessModel: "ecommerce", desktop: empty, mobile: empty },
      [],
      "ru",
    );
  const result = store();
  assert.equal(result.criteria.cta.score, 20);
  assert.equal(result.criteria.trust.score, 0);
  assert.equal(result.pageBenefits.length, 4);
  assert.equal(result.devices[0].positions[0].yPx, 370);
  productScreens[1].observationData!.store!.search = false;
  assert.equal(store().criteria.cta.score, 13);
  delete productScreens[1].observationData!.store!.purchase;
  assert.equal(store().criteria.cta.score, 6);
  assert.equal(
    assess(f, productScreens, { ...vision, desktop: empty, mobile: empty }, [], "ru").criteria.cta
      .score,
    0,
  );
});

test("customer copy excludes instructions", () => {
  const draft = structuredClone(copy);
  draft.variants[1].subtitle = "Следующий шаг — кнопка Получить макет";
  assert.throws(() => validateCopy(audit, draft), /editorial/);
});

test("store benefits support trust experiments without generic keywords", async (t) => {
  const old = process.env.XAI_API_KEY;
  process.env.XAI_API_KEY = "fixture";
  t.after(() => {
    if (old === undefined) delete process.env.XAI_API_KEY;
    else process.env.XAI_API_KEY = old;
  });
  const site = {
    ...f,
    final_url: "https://eurosportt.ru/",
    title: "Магазин спорттоваров",
    h1: [],
    subtitle: "",
    hero: { ...f.hero, h1: [], cta_texts: [] },
    text_excerpt: "Популярные предложения",
  };
  const captures = structuredClone(screens);
  for (const s of captures) {
    const d = s.observationData!;
    d.header.ctas = [];
    d.hero = { h1: "", subheadline: "", text: "Популярные предложения", ctas: [], positions: [] };
    d.store = { search: true, cart: true, purchase: { text: "Купить", yPx: 355 } };
    d.pageBenefits = ["более 20 лет на рынке", "веломастерская", "гарантией от производителя"];
    s.lcpMs = 4472;
  }
  const view = { ...facts, heroCtas: [], headerCtas: [], h1Visible: false };
  const storeVision = { ...vision, businessModel: "ecommerce", desktop: view, mobile: view };
  const draft = {
    category: "Спортивные товары",
    goal: "Оплата",
    segment: "none",
    variants: [
      {
        headline: "Велосипеды и сервис",
        subtitle: "В магазине есть веломастерская",
        cta: "Выбрать товар",
        evidence: "веломастерская",
      },
      {
        headline: "Спортивные товары в Оренбурге",
        subtitle: "Более 20 лет на рынке",
        cta: "Смотреть каталог",
        evidence: "более 20 лет на рынке",
      },
    ],
    experiments: [
      { issue: "mobile", hypothesis: "Ускорить загрузку изображений", effort: "medium" },
      {
        issue: "trust",
        hypothesis: "Показать «20 лет на рынке» рядом с ценой и сравнить долю оплат",
        effort: "low",
      },
      { issue: "offer", hypothesis: "Упомянуть веломастерскую в заголовке", effort: "low" },
      { issue: "tracking", hypothesis: "Проверить событие оплаты", effort: "low" },
    ],
  };
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      choices: [{ message: { content: JSON.stringify(calls++ === 0 ? storeVision : draft) } }],
    }),
  );
  const result = await structuredForecast(site, "ru", captures, []);
  assert.equal(calls, 2);
  assert.equal(
    result.gated?.extended?.snapshot?.generatedCopy.experiments[1].hypothesis,
    draft.experiments[1].hypothesis,
  );
  const a = assess(site, captures, storeVision, [], "ru");
  draft.variants.reverse();
  assert.doesNotThrow(() => makeSnapshot(a, validateCopy(a, draft)));
  draft.experiments[1].hypothesis = "Показать гарантию производителя рядом с ценой";
  assert.doesNotThrow(() => validateCopy(a, draft));
  draft.experiments[1].hypothesis = "Показать 50 лет на рынке рядом с ценой";
  assert.throws(() => validateCopy(a, draft), /Unsupported experiment/);
});

test("cart counter leaves two viable store actions without one-click checkout", () => {
  const view = { ...facts, heroCtas: [], headerCtas: ["0 товар / 0"] };
  const captures = structuredClone(screens);
  for (const screen of captures) {
    screen.observationData!.store = { cart: true, search: true };
    screen.observationData!.hero.ctas = [];
  }
  const store = assess(
    f,
    captures,
    { ...vision, businessModel: "ecommerce", desktop: view, mobile: view },
    [],
    "ru",
  );
  assert.deepEqual(availableActions(store), ["Смотреть каталог", "Выбрать товар"]);
  assert.equal(sameAction("0 товаров / 0 ₽", "Выбрать товар"), false);
  assert.equal(sameAction("Выбрать товары", "Выбрать товар"), true);
  assert.equal(sameAction("Корзина", "В корзину"), true);
});

test("a missing capture is distinguished from rejected copy before requesting AI", async (t) => {
  t.mock.method(console, "error", () => {});
  const request = t.mock.method(globalThis, "fetch", async () => {
    throw Error("unexpected request");
  });
  await assert.rejects(structuredForecast(f, "ru", screens.slice(0, 1), []), {
    code: "CAPTURE_INCOMPLETE",
  });
  assert.equal(request.mock.callCount(), 0);
});

for (const stage of ["VisionFacts", "ReportCopySchema"]) {
  test("schema rejection falls back to validated JSON for " + stage, async (t) => {
    const old = process.env.XAI_API_KEY;
    process.env.XAI_API_KEY = "fixture";
    t.after(() => {
      if (old === undefined) delete process.env.XAI_API_KEY;
      else process.env.XAI_API_KEY = old;
    });
    t.mock.method(console, "error", () => {});
    const modes: string[] = [];
    t.mock.method(globalThis, "fetch", async (_url: unknown, init: RequestInit) => {
      const { response_format: format, messages } = JSON.parse(String(init.body));
      modes.push(format.type);
      if (format.json_schema?.name === stage)
        return new Response("Unsupported response_format json_schema", { status: 400 });
      const visual = Array.isArray(messages[1].content);
      if (format.type === "json_object")
        assert.match(messages[0].content, visual ? /h1Visible/ : /hypothesis/);
      return Response.json({
        choices: [{ message: { content: JSON.stringify(visual ? vision : copy) } }],
      });
    });
    const result = await structuredForecast(f, "ru", screens, []);
    assert.deepEqual(modes, [
      "json_schema",
      stage === "VisionFacts" ? "json_object" : "json_schema",
      "json_object",
    ]);
    assert.deepEqual(result.gated?.extended?.snapshot, makeSnapshot(audit, copy));
  });
}

test("a perfect assessment needs no invented experiments after vision retry", async (t) => {
  const old = process.env.XAI_API_KEY;
  process.env.XAI_API_KEY = "fixture";
  t.after(() => {
    if (old === undefined) delete process.env.XAI_API_KEY;
    else process.env.XAI_API_KEY = old;
  });
  const captures = structuredClone(screens);
  for (const screen of captures) {
    screen.lcpMs = 1800;
    screen.observationData!.coverage = 0;
    screen.observationData!.signals = ["Яндекс.Метрика", "Яндекс.Директ", "Calltouch / Roistat"];
  }
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      choices: [
        {
          message: {
            content: calls++ ? JSON.stringify({ ...vision, mobile: vision.desktop }) : "{",
          },
        },
      ],
    }),
  );
  const result = await structuredForecast(f, "ru", captures, []);
  assert.equal(calls, 2);
  assert.equal(result.public_report.readiness_score, 100);
  assert.equal(result.gated, null);
});

test("general profile supports job board actions without store or SaaS requirements", () => {
  const site = { ...f, language: "en", final_url: "https://jobspresso.co/" };
  const page = assess(site, screens, { ...vision, businessModel: "general" }, [], "ru");
  const draft = structuredClone(copy);
  draft.category = "Сайт вакансий";
  draft.goal = "Найти вакансию";
  draft.variants = [
    {
      headline: "Remote roles",
      subtitle: "Explore roles by location",
      cta: "Find remote jobs",
      evidence: "Remote jobs",
    },
    {
      headline: "Get matching roles",
      subtitle: "Set a job alert for remote jobs",
      cta: "Set a job alert",
      evidence: "Add a Job Alert",
    },
  ];
  assert.deepEqual(availableActions(page), []);
  assert.equal(
    makeSnapshot(page, validateCopy(page, draft)).classification.businessModel,
    "general",
  );
});
