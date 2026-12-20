import { sellingPoints } from "../reports/constants.ts";
import { reportV2Enabled } from "../reports/version.ts";
import {
  observationSchema,
  browserSignals,
  observeZones,
  signalNames,
  type Observation,
} from "./signals.ts";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { fetch } from "undici";
import type { Browser, Route } from "playwright-core";
import type { Screen } from "../../lib/predict-types.ts";
import { CTA_RE, MIN_PAGE_TEXT_LENGTH } from "../constants.ts";
import { pinnedAgent } from "./scrape.server.ts";
import { resolvePublicUrl } from "./ssrf.server.ts";

const mobileAgent =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36";

// Chromium has no network namespace shared with the host. Proxy only public,
// pinned HTTPS GETs. Never pass cookies, credentials or follow redirects here.
function proxy(signal: AbortSignal) {
  let remaining = 12_000_000;
  let requests = 0;
  let navigated = false;
  return async (route: Route) => {
    const req = route.request();
    try {
      if (
        signal.aborted ||
        ++requests > 75 ||
        remaining <= 0 ||
        req.method() !== "GET" ||
        !["document", "stylesheet", "image", "font", "script", "xhr", "fetch"].includes(
          req.resourceType(),
        )
      )
        throw Error();
      if (req.isNavigationRequest()) {
        if (navigated) throw Error();
        navigated = true;
      }
      const target = await resolvePublicUrl(req.url());
      if (target.url.port) throw Error();
      const dispatcher = pinnedAgent(target);
      try {
        const response = await fetch(target.url, {
          dispatcher,
          signal,
          redirect: "manual",
          headers: {
            "user-agent": req.headers()["user-agent"]!,
            accept: req.headers().accept || "*/*",
          },
        });
        if (!response.ok || !response.body) throw Error();
        const chunks = [];
        for await (const chunk of response.body) {
          remaining -= chunk.length;
          if (remaining < 0) throw Error();
          chunks.push(chunk);
        }
        const headers: Record<string, string> = {};
        for (const name of [
          "content-type",
          "access-control-allow-origin",
          "content-security-policy",
        ]) {
          const value = response.headers.get(name);
          if (value) headers[name] = value;
        }
        await route.fulfill({ status: response.status, headers, body: Buffer.concat(chunks) });
      } finally {
        await dispatcher.destroy();
      }
    } catch {
      await route.abort().catch(() => {});
    }
  };
}

function observe() {
  const metrics = { lcpMs: null as number | null, cls: null as number | null };
  Object.defineProperty(window, "__audit", { value: metrics });
  if (PerformanceObserver.supportedEntryTypes.includes("largest-contentful-paint")) {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) metrics.lcpMs = Math.round(entry.startTime);
    }).observe({ type: "largest-contentful-paint", buffered: true });
  }
  let first = 0,
    last = 0,
    sum = 0;
  if (!PerformanceObserver.supportedEntryTypes.includes("layout-shift")) return;
  metrics.cls = 0;
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries() as (PerformanceEntry & {
      hadRecentInput: boolean;
      value: number;
    })[]) {
      if (entry.hadRecentInput) continue;
      const t = entry.startTime;
      if (!sum || t - last >= 1000 || t - first >= 5000) {
        first = t;
        sum = 0;
      }
      last = t;
      sum += entry.value;
      metrics.cls = Math.max(metrics.cls ?? 0, sum);
    }
  }).observe({ type: "layout-shift", buffered: true });
}

async function capture(
  browser: Browser,
  url: string,
  device: Screen["device"],
  signal: AbortSignal,
) {
  const mobile = device === "mobile";
  const viewport = mobile ? { width: 375, height: 812 } : { width: 1920, height: 1080 };
  const context = await browser.newContext({
    viewport,
    isMobile: mobile,
    hasTouch: mobile,
    userAgent: mobile ? mobileAgent : undefined,
    serviceWorkers: "block",
    acceptDownloads: false,
  });
  try {
    await context.route("**/*", proxy(signal));
    await context.addInitScript(observe);
    const page = await context.newPage();
    const enhanced = reportV2Enabled();
    const network = new Set<string>();
    if (enhanced)
      page.on("request", (req) => {
        for (const name of signalNames(req.url(), url)) network.add(name);
      });
    await page.goto(url, { waitUntil: "commit", timeout: 6000 });
    await page.waitForLoadState("load", { timeout: 4000 }).catch(() => {});
    await page
      .waitForFunction(
        (minimum) => (document.body?.innerText.trim().length ?? 0) >= minimum,
        MIN_PAGE_TEXT_LENGTH,
        { timeout: 2000, polling: 150 },
      )
      .catch(() => {});
    await page.waitForTimeout(800);
    const jpeg = (await page.screenshot({ type: "jpeg", quality: 72, timeout: 11000 })).toString(
      "base64",
    );
    const data = await page.evaluate(
      ({ limit, source }) => {
        const match = new RegExp(source, "i");
        const fold = { cta: "", above: false, proof: false, top: null as number | null };
        for (const el of document.querySelectorAll(
          "button,a,input[type=submit],[role=button],p,span,h2,img,li,div",
        )) {
          const r = el.getBoundingClientRect();
          if (
            !r.width ||
            !r.height ||
            r.right <= 0 ||
            r.left >= innerWidth ||
            !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
          )
            continue;
          const action = el.matches("button,a,input[type=submit],[role=button]");
          if (!action && (fold.proof || r.top >= limit || el.childElementCount > 0)) continue;
          const label = (
            el instanceof HTMLInputElement
              ? el.value
              : el.getAttribute("alt") || el.textContent || el.getAttribute("aria-label") || ""
          ).trim();
          if (!label || label.length > 180) continue;
          const visible =
            r.top >= 0 &&
            r.bottom <= limit &&
            el.contains(
              document.elementFromPoint(
                Math.max(0, Math.min(innerWidth - 1, r.left + r.width / 2)),
                r.top + r.height / 2,
              ),
            );
          if (
            visible &&
            /\b(logos|reviews|companies|trusted|testimonials)\b|отзыв|доверяют|компаний/i.test(
              label,
            )
          )
            fold.proof = true;
          if (action && !fold.cta && match.test(label) && r.top >= 0) {
            fold.cta = label;
            fold.top = Math.round(r.top);
            fold.above = visible;
          }
        }
        const { lcpMs, cls } = (window as unknown as { __audit: Pick<Screen, "lcpMs" | "cls"> })
          .__audit;
        const regions = [];
        for (const el of document.querySelectorAll(
          "h1,h2,button,a,input[type=submit],[role=button]",
        )) {
          const rect = el.getBoundingClientRect();
          const x = Math.max(0, rect.x),
            y = Math.max(0, rect.y);
          const w = Math.min(innerWidth, rect.right) - x,
            h = Math.min(innerHeight, rect.bottom) - y;
          if (w < 20 || h < 12 || !el.contains(document.elementFromPoint(x + w / 2, y + h / 2)))
            continue;
          const text = (el instanceof HTMLInputElement ? el.value : el.textContent)
            ?.trim()
            .slice(0, 100);
          if (text)
            regions.push({
              text,
              element: el.getAttribute("role") === "button" ? "button" : el.localName,
              x: x / innerWidth,
              y: y / innerHeight,
              width: w / innerWidth,
              height: h / innerHeight,
            });
          if (regions.length === 30) break;
        }
        const dom = document.documentElement.outerHTML;
        return {
          fold,
          regions,
          lcpMs,
          cls,
          text: document.body.innerText.trim().slice(0, 100000),
          dom: dom.length <= 1_000_000 ? dom : "",
        };
      },
      { limit: mobile ? 600 : 800, source: CTA_RE.source },
    );
    if (!data.text || !Array.isArray(data.regions)) throw Error();
    let observationData: Observation | undefined;
    if (enhanced) {
      const zones = await page.evaluate(observeZones, mobile ? 600 : 800);
      const collect = async () => [
        ...new Set([...(await page.evaluate(browserSignals)), ...network]),
      ];
      const pageText = data.text.replace(/\s+/g, " ");
      observationData = {
        ...zones,
        pageBenefits: sellingPoints.flatMap((pattern) => pageText.match(pattern)?.[0] ?? []),
        signals: await collect(),
        afterConsent: [],
        consentClicked: false,
      };
      if (zones.cookieBanner.visible && !signal.aborted) {
        const accept =
          /^\s*(принять( все| всё)?|согласен|ок|ok|разрешить все|accept( all)?|allow all)( cookies?)?\s*$/i;
        const buttons = page
          .locator(
            '[id*="cookie" i],[class*="cookie" i],[id*="consent" i],[class*="consent" i],[role=dialog]',
          )
          .locator("button:not(form button):not([form])")
          .filter({ hasText: accept });
        if (
          zones.cookieBanner.buttons.some((b) => accept.test(b)) &&
          (await buttons.count()) === 1
        ) {
          try {
            network.clear();
            await buttons.click({ timeout: 600 });
            observationData.consentClicked = true;
            await page.waitForTimeout(3000);
            observationData.afterConsent = await collect();
          } catch {
            /* Preserve the pre-consent measurement. */
          }
        }
      }
    }
    const metric = (n: number | null) =>
      typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : null;
    return {
      ...viewport,
      device,
      jpeg,
      fold: data.fold,
      observationData: observationSchema.safeParse(observationData).data,
      regions: data.regions,
      lcpMs: metric(data.lcpMs),
      cls: metric(data.cls),
      text: data.text.slice(0, 4000),
      dom: data.dom,
    };
  } finally {
    await context.close();
  }
}

// One browser at a time. Give a concurrent capture a slot instead of silently losing both images.
let active = false;
const waiting = new Set<() => void>();
function acquireBrowser(): Promise<boolean> {
  if (!active) {
    active = true;
    return Promise.resolve(true);
  }
  if (waiting.size >= 4) return Promise.resolve(false);
  return new Promise((resolve) => {
    const grant = () => {
      clearTimeout(timer);
      waiting.delete(grant);
      resolve(true);
    };
    const timer = setTimeout(() => {
      waiting.delete(grant);
      resolve(false);
    }, 24000);
    waiting.add(grant);
  });
}

export async function inspectScreens(url: string) {
  if (!(await acquireBrowser())) return [];
  let browser: Browser | undefined;
  const signal = AbortSignal.timeout(24000);
  try {
    const dir = resolve(process.env.AUDIT_BROWSER_DIR || "browser");
    const { chromium } = createRequire(resolve(dir, "runtime.cjs"))(
      "playwright-core",
    ) as typeof import("playwright-core");
    browser = await chromium.launch({
      executablePath: resolve(dir, "launch"),
      args: ["--disable-gpu"],
      env: {},
      timeout: 4000,
    });
    signal.addEventListener("abort", () => void browser?.close(), { once: true });
    const results = await Promise.allSettled([
      capture(browser, url, "desktop", signal),
      capture(browser, url, "mobile", signal),
    ]);
    if (results.some((result) => result.status === "rejected"))
      console.warn("[audit] incomplete capture");
    return results.flatMap((result) => (result.status === "fulfilled" ? [result.value] : []));
  } catch {
    console.warn("[audit] isolated browser unavailable");
    return [];
  } finally {
    await browser?.close().catch(() => {});
    const next = waiting.values().next().value;
    if (next) next();
    else active = false;
  }
}
