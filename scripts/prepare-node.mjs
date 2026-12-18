import { copyFile, readFile, writeFile } from "node:fs/promises";

// Nitro bundles PGlite's JS but the preview database loads its WASM and data
// alongside the bundle. Keep local previews and the STAS smoke test identical.
if ((process.env.NITRO_PRESET?.trim() || "node-server") === "node-server") {
  // Check before Nitro binds its socket, even when DB routes are lazily imported.
  const entry = ".output/server/index.mjs";
  const source = await readFile(entry, "utf8");
  await copyFile("scripts/db-policy.mjs", ".output/server/db-policy.mjs");
  const live = process.env.NITRO_APP_BASE_URL === "/stas/";
  if (live) {
    const { writeEmptyPgliteTemplate } = await import("./pglite-template.mjs");
    await writeEmptyPgliteTemplate(".output/server/empty-pglite.tar.gz");
    await copyFile("deploy/stas-live/temporary-db.mjs", ".output/server/temporary-db.mjs");
  }
  const guard =
    (live ? 'import "./temporary-db.mjs";\n' : "") +
    'import { requireProductionDatabase } from "./db-policy.mjs";\nrequireProductionDatabase(process.env);\n';
  if (!source.startsWith(guard)) await writeFile(entry, guard + source);
  for (const asset of ["pglite.data", "pglite.wasm", "initdb.wasm"]) {
    await copyFile(
      `node_modules/@electric-sql/pglite/dist/${asset}`,
      `.output/server/_libs/${asset}`,
    );
  }
}
