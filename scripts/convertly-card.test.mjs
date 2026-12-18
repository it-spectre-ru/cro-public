import assert from "node:assert/strict";
import test from "node:test";
import { injectGrokPwaHead, snapshotOgIdentity } from "./grok-pwa-shared.mjs";
import { projectRoot } from "./with-app-env.mjs";

test("Convertly uses its own title and share image in the deployed document", () => {
  // Template tests run outside the site root so they can exercise the fallback card.
  const cwd = projectRoot();
  const { site } = snapshotOgIdentity(cwd);
  assert.equal(site.title, "Convertly");
  assert.equal(site.image, "/og.jpg");
  const html = injectGrokPwaHead("<html><head><title>Audit</title></head></html>", {
    cwd,
    host: "convertly.example.org",
    site,
  });
  assert.match(html, /property="og:title" content="Convertly"/);
  assert.match(html, /property="og:image" content="https:\/\/convertly\.example\.org\/og\.jpg"/);
});
