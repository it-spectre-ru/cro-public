import { fileURLToPath } from "node:url";

// Temporary opt-in for the pre-domain release. An explicit runtime setting wins.
process.env.ALLOW_PGLITE ??= "1";

if (!process.env.DATABASE_URL?.trim() && process.env.ALLOW_PGLITE === "1") {
  process.env.STAS_PGLITE_TEMPLATE = fileURLToPath(new URL("./empty-pglite.tar.gz", import.meta.url));
}
