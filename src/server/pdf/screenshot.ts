import type { PDFDocument } from "pdf-lib";

export async function embedScreenshot(doc: PDFDocument, jpeg?: string) {
  if (!jpeg) return null;
  try {
    // Let pdf-lib decode into its own ArrayBuffer. Small Node Buffers may
    // share a slab, and the JPEG reader ignores the view's byteOffset.
    return await doc.embedJpg(jpeg);
  } catch {
    console.warn("[pdf] Could not decode screenshot");
    return null;
  }
}
