import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { writeEmptyPgliteTemplate } from "./pglite-template.mjs";

test("live PGlite starts from a small, empty, writable cluster", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "stas-pglite-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, "empty-pglite.tar.gz");
  await writeEmptyPgliteTemplate(path);
  const db = new PGlite({ loadDataDir: new Blob([await readFile(path)]) });
  await db.waitReady;
  t.after(() => db.close());
  const settings = await db.query("show shared_buffers");
  assert.equal(settings.rows[0].shared_buffers, "8MB");
  const tables = await db.query("select tablename from pg_tables where schemaname = 'public'");
  assert.deepEqual(tables.rows, []);
  await db.exec("create table audits (id int primary key); insert into audits values (1)");
  assert.deepEqual((await db.query("select id from audits")).rows, [{ id: 1 }]);
});
