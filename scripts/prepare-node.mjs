import { copyFile } from "node:fs/promises";

// Nitro bundles PGlite's JS but the preview database loads its WASM and data
// alongside the bundle. Keep local previews and the STAS smoke test identical.
if ((process.env.NITRO_PRESET?.trim() || "node-server") === "node-server") {
  for (const asset of ["pglite.data", "pglite.wasm", "initdb.wasm"]) {
    await copyFile(`node_modules/@electric-sql/pglite/dist/${asset}`, `.output/server/_libs/${asset}`);
  }
}
