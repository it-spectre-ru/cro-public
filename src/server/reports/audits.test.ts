import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { after, before, mock, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { GatedReport, PublicReport } from "../../lib/predict-types.ts";
import { PRO_AMOUNT_CENTS } from "../constants.ts";

const db = new PGlite();
const sql = async (strings: TemplateStringsArray, ...values: unknown[]) =>
  (await db.sql(strings, ...values)).rows;
mock.module("../../lib/db.ts", { namedExports: { getSql: async () => sql } });
const {
  getAudit,
  getAuditHeader,
  getStatusAudit,
  saveAudit,
  markAuditPaid,
  savePstOrder,
  hasPstOrder,
  pstOrderBatches,
  maintainAudits,
} = await import("./audits.server.ts");
before(async () => {
  for (const name of (await readdir("migrations")).filter((file) => file.endsWith(".sql")).sort()) {
    await db.exec(await readFile("migrations/" + name, "utf8"));
  }
});
after(async () => {
  await db.close();
});

function save(id: string, host = "example.org") {
  return saveAudit({
    id,
    targetUrl: "https://" + host,
    publicReport: { locale: "en", summary: host } as PublicReport,
    gated: { revenue_note: host } as GatedReport,
  });
}

test("unpaid status omits gated data and a repeated save cannot overwrite paid content", async () => {
  const id = crypto.randomUUID();
  const order = crypto.randomUUID();
  await save(id);
  assert.equal((await getStatusAudit(id))?.gated, null);
  assert.equal((await getAuditHeader(id))?.locale, "en");
  assert.ok(await savePstOrder(id, order));
  assert.ok(await hasPstOrder(id, order, true));
  const notice = {
    auditId: id,
    paymentId: order,
    eventId: order,
    amountCents: PRO_AMOUNT_CENTS,
    currency: "usdt",
    email: null,
    transactionId: null,
  };
  assert.ok(await markAuditPaid(notice));
  assert.equal(await markAuditPaid(notice), false);
  assert.equal(await hasPstOrder(id, order, true), false);
  assert.ok(await hasPstOrder(id, order));
  const paid = await getAudit(id);
  assert.ok(paid?.isPaid);
  assert.deepEqual((await getStatusAudit(id))?.gated, paid.gated);
  await save(id, "another.example.org");
  assert.deepEqual(await getAudit(id), paid);
});

test("webhook batches include every order exactly once, including timestamp ties", async () => {
  const id = crypto.randomUUID();
  await save(id);
  const ids = Array.from({ length: 12 }, () => crypto.randomUUID());
  for (const key of ids) await savePstOrder(id, key);
  await db.sql`update pst_orders set created_at=now() where audit_id=${id}`;
  const batches: string[][] = [];
  for await (const batch of pstOrderBatches(id)) batches.push(batch);
  assert.deepEqual(
    batches.map((batch) => batch.length),
    [5, 5, 2],
  );
  assert.deepEqual(batches.flat().sort(), ids.sort());
});

test("cleanup only removes stale unpaid audits without payment or delivery activity", async (t) => {
  const previous = process.env.AUDIT_RETENTION_DAYS;
  t.after(() => {
    if (previous === undefined) delete process.env.AUDIT_RETENTION_DAYS;
    else process.env.AUDIT_RETENTION_DAYS = previous;
  });
  process.env.AUDIT_RETENTION_DAYS = "30";
  // PGlite also uses the JS clock. Advance it before creating the active lease.
  const now = Date.now();
  t.mock.method(Date, "now", () => now + 3600001);
  await db.exec(`
   insert into audits(id,target_url,public_report,gated_report,created_at)
   select x,'https://example.org','{}','{}',now()-interval '31 days'
   from unnest(array['stale','paid','order','lease','event','delivery','fresh']) as x;
   update audits set is_paid=true where id='paid';
   update audits set checkout_until=now()+ interval '1 minute' where id='lease';
   update audits set created_at=now() where id='fresh';
   insert into pst_orders(order_id,audit_id) values ('invoice','order');
   insert into payment_events(event_id,audit_id) values ('received','event');
   insert into report_deliveries(id,audit_id,channel,slot,recipient_hash,locale,wants_reminder,reminder_at)
   values(gen_random_uuid(),'delivery','email',1,'hash','en',true,now()+interval '1 day');
 `);
  await maintainAudits();
  assert.equal(await getAuditHeader("stale"), null);
  for (const id of ["paid", "order", "lease", "event", "delivery", "fresh"])
    assert.ok(await getAuditHeader(id), id);
});
