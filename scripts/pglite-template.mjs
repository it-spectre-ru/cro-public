import { writeFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

// initdb uses a second WASM instance. Run it before the candidate, smoke client
// and HTTP server overlap. Never open an existing database or include app data.
export async function writeEmptyPgliteTemplate(path) {
  const db = new PGlite({
    initDbStartParams: ["--wal-segsize=1", "-c", "shared_buffers=8MB"],
    postgresqlconf: "shared_buffers = '8MB'",
  });
  await db.waitReady;
  try {
    const dump = await db.dumpDataDir("gzip");
    await writeFile(path, new Uint8Array(await dump.arrayBuffer()));
  } finally {
    await db.close();
  }
}
