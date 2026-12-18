import { createHmac } from "node:crypto";
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { PRO_AMOUNT_CENTS } from "../constants.ts";

const audit = {
  id: "11111111-1111-4111-8111-111111111111",
  isPaid: false,
  publicReport: { locale: "en" },
};
const id = "22222222-2222-4222-8222-222222222222";
const merchant = "33333333-3333-4333-8333-333333333333";
const orders: string[] = [];
let locked = false;
const fullAudit = mock.fn(async () => audit);
const statusAudit = mock.fn(async () => audit);
const markPaid = mock.fn(async (_notice: { paymentId: string }) => true);
Object.assign(process.env, {
  PST_SECRET_KEY: "test",
  PST_MERCHANT_UUID: merchant,
  PST_API_BASE_URL: "https://example.org",
});
mock.module("../reports/audits.server.ts", {
  namedExports: {
    getAuditHeader: async () => audit,
    getAudit: fullAudit,
    getStatusAudit: statusAudit,
    pstOrderBatches: async function* () {
      for (let i = 0; i < orders.length; i += 5) yield orders.slice(i, i + 5);
    },
    claimCheckout: async () => {
      if (locked) return false;
      locked = true;
      return true;
    },
    releaseCheckout: async () => {
      locked = false;
    },
    recentPstOrders: async () => [...orders],
    savePstOrder: async (_: string, key: string) => Boolean(orders.unshift(key)),
    hasPstOrder: async () => true,
    markAuditPaid: markPaid,
    confirmWebhookMetrics: mock.fn(),
  },
});
mock.module("../reports/report-access.server.ts", {
  namedExports: {
    paymentsEnabled: () => true,
    freeReportDownloads: () => false,
    reportDownloadUrl: mock.fn(),
    downloadAuditReport: mock.fn(),
  },
});
const { handleCreateCheckout, handlePaymentWebhook, handleAuditStatus } =
  await import("./payments.server.ts");
function request() {
  return new Request("https://example.org", {
    method: "POST",
    body: JSON.stringify({ audit_id: audit.id, lang: "en" }),
  });
}
const details = { status: "pending", merchant_uuid: merchant, uuid: id };
const valid = { chain: "tron", currency: "USDT", deposit_address: "address", amount: "19.0" };
test("malformed webhook returns 400 and unsigned JSON returns 401", async () => {
  const bad = await handlePaymentWebhook(
    new Request("https://example.org", { method: "POST", body: "{" }),
  );
  assert.equal(bad.status, 400);
  assert.equal((await handlePaymentWebhook(request())).status, 401);
});
test("concurrent checkout creates one invoice, retries reuse it after unavailable variants", async (t) => {
  let creates = 0;
  let variants = () => Response.json({ variants: [] });
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    if (init.method === "POST") {
      creates++;
      const payload = JSON.parse(String(init.body));
      assert.equal(payload.order.product, "Pro conversion audit");
      assert.equal(payload.amount, (PRO_AMOUNT_CENTS / 100).toFixed(2));
      return Response.json({ data: { uuid: id } });
    }
    return url.endsWith("/payment-variants") ? variants() : Response.json({ data: details });
  });
  const results = await Promise.all([
    handleCreateCheckout(request()),
    handleCreateCheckout(request()),
  ]);
  for (const result of results) {
    assert.equal(result.status, 502);
    assert.equal((await result.json()).error.code, "PAYMENT_UPSTREAM");
  }
  for (const failure of [
    () => Response.json([valid], { status: 503 }),
    () => Response.json([{ ...valid, amount: "0" }]),
    () => {
      throw new Error("offline");
    },
  ]) {
    variants = failure;
    assert.equal((await handleCreateCheckout(request())).status, 502);
  }
  variants = () => Response.json({ data: { payment_variants: [null, valid] } });
  const response = await handleCreateCheckout(request());
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.order_uuid, id);
  assert.equal(data.amount, (PRO_AMOUNT_CENTS / 100).toFixed(2));
  assert.deepEqual(data.variants, [
    { network: "tron", token: "USDT", address: "address", amount: "19.0" },
  ]);
  assert.equal(creates, 1);
  assert.equal(locked, false);
});
test("a failed lookup never triggers a second POST", async (t) => {
  orders.splice(0, orders.length, id);
  const upstream = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 503 }),
  );
  assert.equal((await handleCreateCheckout(request())).status, 502);
  assert.equal(upstream.mock.callCount(), 1);
  assert.equal(upstream.mock.calls[0].arguments[1]?.method, undefined);
});
test("polling is coalesced and refreshes after eight seconds", async (t) => {
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  const upstream = t.mock.method(globalThis, "fetch", async () => Response.json(details));
  const poll = () => handleAuditStatus(audit.id, new URLSearchParams({ order_id: id }));
  await Promise.all([poll(), poll()]);
  assert.equal(upstream.mock.callCount(), 1);
  now += 8001;
  await poll();
  assert.equal(upstream.mock.callCount(), 2);
  assert.equal(fullAudit.mock.callCount(), 0);
  assert.equal(statusAudit.mock.callCount(), 3);
});

test("an expired invoice is replaced once, a competing lease blocks creation", async (t) => {
  orders.splice(0, orders.length, id);
  const fresh = "44444444-4444-4444-8444-444444444444";
  const upstream = t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    if (init.method === "POST") return Response.json({ uuid: fresh });
    if (url.endsWith(id)) return Response.json({ ...details, status: "expired" });
    if (url.endsWith(fresh)) return Response.json({ ...details, uuid: fresh });
    return Response.json([valid]);
  });
  locked = true;
  assert.equal((await handleCreateCheckout(request())).status, 409);
  assert.equal(upstream.mock.callCount(), 0);
  locked = false;
  const response = await handleCreateCheckout(request());
  assert.equal(response.status, 200);
  assert.equal((await response.json()).order_uuid, fresh);
  assert.equal(orders[0], fresh);
});

test("signed webhook without UUID finds a completed order beyond the first five", async (t) => {
  const history = Array.from({ length: 6 }, () => crypto.randomUUID());
  orders.splice(0, orders.length, ...history);
  const data = {
    merchant_uuid: merchant,
    status: "completed",
    meta: { id: audit.id },
    target_currency: "usdt",
    amount: "19.000000",
  };
  const digest = createHmac("sha256", "test").update(JSON.stringify({ data })).digest("hex");
  const key = process.env.PST_KEY_ID || "merchant";
  const request = new Request("https://example.org", {
    method: "POST",
    body: JSON.stringify({ data, signatures: { [key]: "sha256=" + digest } }),
  });
  const upstream = t.mock.method(globalThis, "fetch", async (url: string) => {
    const uuid = url.split("/").pop();
    return Response.json({
      data: { ...data, uuid, status: uuid === history[5] ? "completed" : "expired" },
    });
  });
  const result = await handlePaymentWebhook(request);
  assert.equal(result.status, 200);
  assert.equal(upstream.mock.callCount(), 6);
  assert.equal(markPaid.mock.callCount(), 1);
  assert.equal(markPaid.mock.calls[0].arguments[0].paymentId, history[5]);
});
