import assert from "node:assert/strict";
import test from "node:test";
import { PDFDocument } from "pdf-lib";
import { embedScreenshot } from "./screenshot.ts";

const smallJpeg =
  "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAMABADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAAAP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AL+AD//Z";

test("a small JPEG embeds correctly even when another capture is corrupt", async () => {
  const doc = await PDFDocument.create();
  const page = doc.addPage();
  assert.equal(await embedScreenshot(doc), null);
  assert.equal(await embedScreenshot(doc, "invalid"), null);
  const image = await embedScreenshot(doc, smallJpeg);
  assert.ok(image);
  assert.equal(image.width, 16);
  assert.equal(image.height, 12);
  page.drawImage(image);
  const pdf = await PDFDocument.load(await doc.save());
  assert.equal(pdf.getPageCount(), 1);
});
