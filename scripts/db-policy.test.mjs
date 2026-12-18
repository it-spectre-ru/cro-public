import assert from "node:assert/strict";
import test from "node:test";
import { requireProductionDatabase } from "./db-policy.mjs";

test("production requires PostgreSQL or an explicit temporary database opt-in", () => {
  for (const DATABASE_URL of [undefined, "", " "]) {
    for (const ALLOW_PGLITE of [undefined, "0", "true"]) {
      assert.throws(
        () => requireProductionDatabase({ DATABASE_URL, ALLOW_PGLITE }),
        /DATABASE_URL/,
      );
    }
    requireProductionDatabase({ DATABASE_URL, ALLOW_PGLITE: "1" });
  }
  requireProductionDatabase({ DATABASE_URL: "postgres://db/example" });
});

test("the temporary STAS opt-in respects the runtime override", async (t) => {
  const previous = process.env.ALLOW_PGLITE;
  t.after(() => {
    if (previous === undefined) delete process.env.ALLOW_PGLITE;
    else process.env.ALLOW_PGLITE = previous;
  });
  delete process.env.ALLOW_PGLITE;
  await import("../deploy/stas-live/temporary-db.mjs?default");
  assert.equal(process.env.ALLOW_PGLITE, "1");
  process.env.ALLOW_PGLITE = "0";
  await import("../deploy/stas-live/temporary-db.mjs?override");
  assert.equal(process.env.ALLOW_PGLITE, "0");
});
