import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { openRecipient } from "./report-delivery-config.server.ts";

const auditId = "11111111-1111-4111-8111-111111111111";
const key = "ab".repeat(32);
Object.assign(process.env, {
  REPORT_PUBLIC_URL: "https://example.org/stas/",
  REPORT_CONTACT_KEY: key,
  RESEND_API_KEY: "test",
  REPORT_EMAIL_FROM: "reports@example.org",
  CRON_SECRET: "a".repeat(32),
});
let paid = false;
let status = "send";
const completeDelivery = mock.fn(async (_delivery: unknown, reminder: boolean) => reminder);
const beginDelivery = mock.fn(async (input: { ciphertext: string; wants_reminder: boolean }) => ({
  status,
  reminder: false,
  delivery: { ...input, id: auditId, audit_id: auditId, recipient_ciphertext: input.ciphertext },
}));
mock.module("../reports/audits.server.ts", {
  namedExports: {
    maintainAudits: mock.fn(),
    getAuditHeader: async () => ({ targetUrl: "https://shop.example.org/", isPaid: paid }),
  },
});
mock.module("./report-deliveries.server.ts", {
  namedExports: {
    beginDelivery,
    completeDelivery,
    cancelReportReminder: mock.fn(),
    claimReportReminders: mock.fn(),
  },
});
const { handleReportEmail, handleReportReminders } = await import("./report-delivery.server.ts");
const email = "reader@example.org";
function request(body: unknown = { auditId, email, locale: "ru", reminder: true }) {
  return new Request("https://example.org/", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

test("rejects invalid and oversized requests before reserving delivery", async () => {
  for (const data of [{ auditId, email: "x" }, "a".repeat(17000)]) {
    assert.equal((await handleReportEmail(request(data))).status, 400);
  }
  assert.equal(beginDelivery.mock.callCount(), 0);
  assert.equal((await handleReportReminders(request())).status, 401);
});

test("sends a saved link, encrypts the recipient and suppresses paid reminders", async (t) => {
  const send = t.mock.method(globalThis, "fetch", async () => Response.json({}));
  for (paid of [false, true]) {
    const response = await handleReportEmail(request());
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { reminder: !paid });
    const input = beginDelivery.mock.calls.at(-1)!.arguments[0];
    assert.ok(!JSON.stringify(input).includes(email));
    assert.equal(openRecipient(Buffer.from(key, "hex"), input.ciphertext), email);
    assert.equal(input.wants_reminder, !paid);
    const message = JSON.parse(String(send.mock.calls.at(-1)!.arguments[1]?.body));
    assert.deepEqual(message.to, [email]);
    assert.ok(message.text.includes("/stas/?audit_id=" + auditId));
  }
});

test("duplicates and throttled requests do not send, transport errors remain retryable", async (t) => {
  const send = t.mock.method(globalThis, "fetch", async () => {
    throw new Error(email);
  });
  const completed = completeDelivery.mock.callCount();
  for (const [state, code] of [
    ["sent", 200],
    ["limited", 429],
    ["send", 503],
  ] as const) {
    status = state;
    const response = await handleReportEmail(request());
    assert.equal(response.status, code);
    assert.ok(!(await response.text()).includes(email));
  }
  assert.equal(send.mock.callCount(), 1);
  assert.equal(completeDelivery.mock.callCount(), completed);
});
