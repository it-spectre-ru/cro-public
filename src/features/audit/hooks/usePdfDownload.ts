import { useState, type MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import { trackAction } from "./useAuditMetrics";
import { PDF_REVOKE_MS } from "./constants";

export function usePdfDownload(url: string | null, traceId?: string) {
  const { t } = useTranslation("report");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<
    "downloadFailed" | "downloadExpired" | "downloadLocked" | null
  >(null);

  async function downloadPdf(event: MouseEvent<HTMLAnchorElement>) {
    if (url && !pending) trackAction("pdf_requested", traceId);
    if (!url || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (pending) return;
    setError(null);
    setPending(true);
    try {
      const response = await fetch(url, { cache: "no-store" });
      if (
        !response.ok ||
        response.headers.get("content-type")?.split(";")[0] !== "application/pdf"
      ) {
        setError(
          response.status === 404
            ? "downloadExpired"
            : response.status === 403
              ? "downloadLocked"
              : "downloadFailed",
        );
        return;
      }
      const blob = await response.blob();
      if ((await blob.slice(0, 5).text()) !== "%PDF-") {
        setError("downloadFailed");
        return;
      }
      const link = document.createElement("a");
      link.download =
        response.headers.get("content-disposition")?.match(/filename="([^"]+\.pdf)"/i)?.[1] ??
        "convertly.pdf";
      link.href = URL.createObjectURL(blob);
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(link.href), PDF_REVOKE_MS);
    } catch {
      setError("downloadFailed");
    } finally {
      setPending(false);
    }
  }

  return { downloadPdf, pending, error: error ? t(error) : null };
}
