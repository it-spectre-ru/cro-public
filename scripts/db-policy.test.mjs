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
