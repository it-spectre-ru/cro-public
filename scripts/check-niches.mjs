import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { catalogSchema } from "../src/features/audit/nicheSchema.ts";

for (const locale of ["", ".en"]) {
  const data = JSON.parse(readFileSync(`public/data/niche-audits-v2${locale}.json`, "utf8"));
  for (const { slug, auditExample } of catalogSchema.parse(data).niches) {
    for (const variant of ["before", "after"]) {
      const path = auditExample[variant + "Image"];
      assert.equal(path, `/images/audits/${slug}${locale ? "-en" : ""}-${variant}.webp`);
      const bytes = readFileSync("public" + path);
      assert.equal(bytes.toString("ascii", 8, 16), "WEBPVP8X", path);
      const [w, h] = auditExample.imageAspect.split("/").map(Number);
      assert.equal((bytes.readUIntLE(24, 3) + 1) * h, (bytes.readUIntLE(27, 3) + 1) * w, path);
    }
  }
}
