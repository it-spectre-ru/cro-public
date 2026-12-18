import { Agent, fetch as undiciFetch } from "undici";
import { findNoscriptRedirect } from "./extract.server.ts";
import { resolvePublicUrl, SsrfError, type ResolvedTarget } from "./ssrf.server.ts";
import { FETCH_BUDGET_MS, MAX_BYTES, MAX_REDIRECTS, USER_AGENT } from "../constants.ts";

export class ScrapeError extends Error {
  constructor(
    public code: "INVALID_URL" | "TARGET_SITE_UNREACHABLE" | "TARGET_SITE_BLOCKED" | "UNSUPPORTED_CONTENT" | "SSRF_BLOCKED" | "TOO_MANY_REDIRECTS" | "THIN_CONTENT",
    message: string,
  ) {
    super(message);
    this.name = "ScrapeError";
  }
}

export type PageCapture = {
  requestedUrl: string;
  finalUrl: string;
  redirectCount: number;
  usedNoscript?: boolean;
  status: number;
  ttfbMs: number;
  downloadMs: number;
  htmlBytes: number;
  html: string;
};

export function pinnedAgent(target: ResolvedTarget): Agent {
  return new Agent({
    connect: {
      rejectUnauthorized: true,
      lookup: (_hostname, options, callback) => {
        const record = { address: target.address, family: target.family };
        if (options.all) {
          callback(null, [record]);
          return;
        }
        callback(null, record.address, record.family);
      },
    },
  });
}

function decodeHtml(buffer: Uint8Array, contentType: string): string {
  const head = new TextDecoder("utf-8", { fatal: false }).decode(buffer.subarray(0, 2048));
  const fromHeader = /charset=([^;\s]+)/i.exec(contentType)?.[1];
  const fromMeta = /charset=["']?\s*([\w.:-]+)/i.exec(head)?.[1];
  const label = (fromHeader ?? fromMeta ?? "utf-8").trim().toLowerCase().replaceAll("_", "-");
  try {
    return new TextDecoder(label).decode(buffer);
  } catch {
    return new TextDecoder("utf-8").decode(buffer);
  }
}

function looksBlocked(status: number, html: string): boolean {
  if (status === 401 || status === 403 || status === 429 || status === 503) return true;
  const sample = html.slice(0, 12_000).toLowerCase();
  const markers = [
    "cf-browser-verification",
    "cf-mitigated",
    "just a moment",
    "attention required",
    "checking your browser",
    "hcaptcha",
    "g-recaptcha",
    "access denied",
    "/cdn-cgi/challenge",
  ];
  return markers.some((marker) => sample.includes(marker)) && html.length < 120_000;
}

async function readLimited(body: ReadableStream<Uint8Array> | null, signal: AbortSignal): Promise<Uint8Array> {
  if (!body) return new Uint8Array();
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      if (signal.aborted) throw new ScrapeError("TARGET_SITE_UNREACHABLE", timeoutMessage());
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > MAX_BYTES) {
        throw new ScrapeError(
          "TARGET_SITE_UNREACHABLE",
          "Страница слишком большая для первичного разбора (больше 1,5 МБ HTML).",
        );
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

function timeoutMessage(): string {
  return "Не удалось загрузить страницу: таймаут соединения (12 сек). Проверьте доступность сайта или настройки файрвола.";
}

function unreachable(cause: unknown): ScrapeError {
  if (cause instanceof ScrapeError) return cause;
  if (cause instanceof SsrfError) return new ScrapeError(cause.code, cause.message);
  if (cause instanceof Error && (cause.name === "TimeoutError" || cause.name === "AbortError")) {
    return new ScrapeError("TARGET_SITE_UNREACHABLE", timeoutMessage());
  }
  return new ScrapeError(
    "TARGET_SITE_UNREACHABLE",
    "Не удалось загрузить страницу. Проверьте доступность сайта или настройки файрвола.",
  );
}

export async function scrapePage(requestedUrl: string, parentSignal?: AbortSignal): Promise<PageCapture> {
  const started = performance.now();
  const budget = AbortSignal.timeout(FETCH_BUDGET_MS);
  const signal = parentSignal ? AbortSignal.any([parentSignal, budget]) : budget;
  let current = requestedUrl;
  let redirectCount = 0;
  let usedNoscript = false;
  let ttfbMs = 0;

  try {
    while (true) {
      const target = await resolvePublicUrl(current);
      const agent = pinnedAgent(target);
      try {
        const response = await undiciFetch(target.url, {
          method: "GET",
          redirect: "manual",
          headers: {
            accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
            "accept-language": "ru,en;q=0.8",
            "user-agent": USER_AGENT,
          },
          dispatcher: agent,
          signal,
        });

        if (ttfbMs === 0) ttfbMs = Math.round(performance.now() - started);
        const status = response.status;
        if (status >= 300 && status < 400) {
          const location = response.headers.get("location");
          await response.body?.cancel();
          if (!location) {
            throw new ScrapeError("TARGET_SITE_UNREACHABLE", "Сайт ответил редиректом без адреса назначения.");
          }
          if (redirectCount >= MAX_REDIRECTS) {
            throw new ScrapeError(
              "TOO_MANY_REDIRECTS",
              "Слишком много переадресаций (больше 3). Проверьте конечный адрес страницы.",
            );
          }
          const next = new URL(location, target.url).toString();
          if (next === current) {
            throw new ScrapeError("TOO_MANY_REDIRECTS", "Сайт зациклил переадресацию.");
          }
          redirectCount += 1;
          current = next;
          continue;
        }

        const contentType = response.headers.get("content-type") ?? "";
        if (status >= 400) {
          await response.body?.cancel();
          if (status === 401 || status === 403 || status === 429 || status === 503) {
            throw new ScrapeError(
              "TARGET_SITE_BLOCKED",
              `Сайт отказал в доступе (код ${status}). Часто это защита Cloudflare, капча или файрвол.`,
            );
          }
          throw new ScrapeError(
            "TARGET_SITE_UNREACHABLE",
            `Страница ответила кодом ${status}. Проверьте адрес.`,
          );
        }
        if (contentType && !/text\/html|application\/xhtml\+xml/i.test(contentType)) {
          await response.body?.cancel();
          throw new ScrapeError(
            "UNSUPPORTED_CONTENT",
            "По этому адресу не HTML-страница. Нужен лендинг или сайт, а не файл.",
          );
        }

        const bytes = await readLimited(response.body as unknown as ReadableStream<Uint8Array> | null, signal);
        const html = decodeHtml(bytes, contentType);
        if (looksBlocked(status, html)) {
          throw new ScrapeError(
            "TARGET_SITE_BLOCKED",
            "Страница закрыта проверкой браузера или капчей. Разбор по такому ответу был бы пустым.",
          );
        }
        if (!usedNoscript && redirectCount < MAX_REDIRECTS) {
          const alternate = findNoscriptRedirect(html, target.url);
          if (alternate) {
            usedNoscript = true;
            redirectCount += 1;
            current = alternate.href;
            continue;
          }
        }
        const downloadMs = Math.round(performance.now() - started);
        return {
          requestedUrl,
          finalUrl: target.url.toString(),
          redirectCount,
          usedNoscript,
          status,
          ttfbMs,
          downloadMs,
          htmlBytes: bytes.byteLength,
          html,
        };
      } finally {
        await agent.close();
      }
    }
  } catch (cause) {
    throw unreachable(cause);
  }
}
