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
  confirmWebhookMetrics,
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
  assert.equal(await confirmWebhookMetrics(id, order), null);
  assert.ok(await markAuditPaid(notice));
  assert.equal(await confirmWebhookMetrics(id, crypto.randomUUID()), null);
  const claims = await Promise.all([
    confirmWebhookMetrics(id, order),
    confirmWebhookMetrics(id, null),
  ]);
  assert.equal(claims.filter(Number.isFinite).length, 1);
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

test("predict → preview → PST checkout → signed webhook → persistent paid access", async (t) => {
  const { createHmac } = await import("node:crypto");
  const merchant = crypto.randomUUID();
  const order = crypto.randomUUID();
  Object.assign(process.env, {
    VITE_AUDIT_METRICS: "true",
    PST_SECRET_KEY: "test",
    PST_MERCHANT_UUID: merchant,
    PST_API_BASE_URL: "https://example.org",
    PST_KEY_ID: "test",
  });
  t.mock.module("./report-access.server.ts", {
    namedExports: {
      freeReportDownloads: () => false,
      paymentsEnabled: () => true,
      reportDownloadUrl: () => "download",
      downloadAuditReport: mock.fn(),
    },
  });
  t.mock.module("../ai/analyze.server.ts", {
    namedExports: {
      analyze: async () => ({
        response: { public_report: { locale: "en", readiness_score: 60 }, error: null },
        gated: { fixes: [], antipatterns: [], extended: { screens: [{}, {}] } },
      }),
    },
  });
  const { handlePredictRequest } = await import("../ai/predict-route.server.ts");
  const { handlePaymentWebhook, handleCreateCheckout, handleAuditStatus } =
    await import("../payments/payments.server.ts");
  const logs: string[] = [];
  t.mock.method(console, "info", (line: string) => logs.push(line));
  const post = (body: unknown) =>
    new Request("https://example.org", { method: "POST", body: JSON.stringify(body) });
  const predict = async () =>
    (await handlePredictRequest(post({ url: "https://1.1.1.1", lang: "en" }))).json();
  const first = await predict();
  assert.equal(first.public_report.readiness_score, 60);
  assert.equal(first.metrics.forecast_cache_hit, false);
  const cached = await predict();
  assert.equal(cached.metrics.forecast_cache_hit, true);
  assert.equal(cached.metrics.html_cache_hit, false);
  assert.notEqual(cached.trace_id, first.trace_id);
  const id = first.report_id;
  const status = async (auditId = id) =>
    (await handleAuditStatus(auditId, new URLSearchParams())).json();
  assert.equal((await status()).pro_report, null);
  const data = {
    merchant_uuid: merchant,
    uuid: order,
    meta: { id },
    status: "completed",
    amount: "19.00",
    target_currency: "usdt",
  };
  const notify = () => {
    const mac = createHmac("sha256", "test").update(JSON.stringify({ data })).digest("hex");
    return handlePaymentWebhook(post({ data, signatures: { test: "sha256=" + mac } }));
  };
  assert.equal((await notify()).status, 404);
  t.mock.method(globalThis, "fetch", async (url: string) =>
    url.endsWith("/payment-variants")
      ? Response.json([
          { chain: "tron", currency: "USDT", deposit_address: "address", amount: "19.0" },
        ])
      : Response.json({ data: { ...data, status: "pending" } }),
  );
  const invoice = await handleCreateCheckout(post({ audit_id: id, lang: "en" }));
  assert.equal((await invoice.json()).order_uuid, order);
  assert.equal((await notify()).status, 200);
  assert.equal((await notify()).status, 200);
  assert.equal((await status()).pro_report.readiness_score, 60);
  assert.equal((await status(cached.report_id)).pro_report, null);
  const money = logs
    .map((line) => JSON.parse(line))
    .filter((e) => ["payment_succeeded", "report_unlocked"].includes(e.event));
  assert.deepEqual(
    money.map((e) => e.event),
    ["payment_succeeded", "report_unlocked"],
  );
  assert.ok(money.every((e) => e.trace_id === first.trace_id && e.source === "server"));
  assert.ok(!logs.join("").includes(id));
});
