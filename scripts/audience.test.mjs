import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { auditQuery, resolveAudience } from "../src/lib/audience.ts";
import { audienceSlugs } from "../src/lib/constants.ts";

test("each campaign has a complete first screen in both languages", () => {
  assert.equal(new Set(audienceSlugs).size, 8);
  for (const locale of ["ru", "en"]) {
    const path = new URL(`../src/i18n/locales/${locale}/audit.json`, import.meta.url);
    const { audiences } = JSON.parse(readFileSync(path, "utf8"));
    for (const slug of audienceSlugs) {
      const { headline, headlineAccent, intro } = audiences[slug];
      assert.ok(headline.trim() && headlineAccent.trim() && intro.trim());
      const params = new URLSearchParams(auditQuery(locale, "auto", slug));
      assert.equal(params.get("lang"), locale);
      assert.equal(params.get("niche"), "auto");
      assert.equal(resolveAudience(params.get("utm_audience")), slug);
    }
  }
});

test("missing and unknown campaign values use the default page", () => {
  for (const value of [undefined, null, "", "unknown", "__proto__", ["choice-overload"]]) {
    assert.equal(resolveAudience(value), undefined);
    assert.equal(auditQuery("ru", null, value), "?lang=ru");
  }
});
