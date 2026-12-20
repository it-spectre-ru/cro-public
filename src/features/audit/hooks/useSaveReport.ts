import { EMAIL_TIMEOUT_MS } from "./constants";
import { useState, type FormEvent } from "react";
import type { Locale } from "@/i18n";
import type { ReportDeliveryOptions } from "@/lib/predict-types";

type Feedback = "sent" | "sentReminder" | "deliveryError" | "deliveryLimited" | "reportMissing";

export function useSaveReport(auditId: string, locale: Locale, options: ReportDeliveryOptions) {
  const [reminder, setReminder] = useState(false);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [copyAttempt, setCopyAttempt] = useState(0);
  const [copyState, setCopyState] = useState<"copied" | "manual" | null>(null);
  const base =
    options.publicUrl ??
    (typeof window === "undefined"
      ? null
      : new URL(import.meta.env.BASE_URL, window.location.origin).href);
  const url = base ? new URL(base) : null;
  url?.searchParams.set("audit_id", auditId);
  url?.searchParams.set("lang", locale);
  const link = url?.href ?? "";
  const mailto = link
    ? `mailto:?subject=${encodeURIComponent("Convertly")}&body=${encodeURIComponent(link)}`
    : null;

  const telegram = options.telegramBot
    ? new URL(`https://t.me/${options.telegramBot}`)
    : new URL("https://t.me/share/url");
  if (options.telegramBot)
    telegram.searchParams.set("start", `${locale}_${Number(reminder)}_${auditId}`);
  else telegram.searchParams.set("url", link);

  async function sendEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const email = new FormData(event.currentTarget).get("email");
    setPending(true);
    setFeedback(null);
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}api/v1/report-delivery/email`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ auditId, email, locale, reminder }),
        signal: AbortSignal.timeout(EMAIL_TIMEOUT_MS),
      });
      if (response.ok) {
        const data = (await response.json()) as { reminder?: boolean };
        setFeedback(data.reminder ? "sentReminder" : "sent");
      } else {
        setFeedback(
          response.status === 429
            ? "deliveryLimited"
            : response.status === 404
              ? "reportMissing"
              : "deliveryError",
        );
      }
    } catch {
      setFeedback("deliveryError");
    } finally {
      setPending(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopyAttempt((current) => current + 1);
      setCopyState("copied");
    } catch {
      setCopyState("manual");
    }
  }

  return {
    link,
    mailto,
    telegram: telegram.href,
    reminder,
    setReminder,
    sendEmail,
    pending,
    feedback,
    copyAttempt,
    copyState,
    copyLink,
  };
}
