import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  hasPstSignatures,
  readPaidNotice,
  verifyGenericSignature,
  verifyPstSignatures,
  verifyStripeSignature,
} from "./payment-signature.ts";
import { toProReport } from "../reports/pro-report.ts";

const auditId = "11111111-1111-4111-8111-111111111111";

test("domain file is the exact verification token", () => {
  const body = readFileSync("public/pst-verify-Wi3Tk2ZRWoLOnCtT.txt");
  assert.deepEqual(body, Buffer.from("Wi3Tk2ZRWoLOnCtT"));
});

test("pst.net crypto merchant webhook verifies multi-key HMAC-SHA256 (including PHP slash escaping) and maps completed order", () => {
  const unsigned = {
    data: {
      merchant_uuid: "0197f6f5-f8d4-73c2-ae7d-b1f5b89f1234",
      target_network: "tron",
      target_currency: "usdt",
      amount: "19.00",
      meta: {
        merchant: "AI-аудит конверсии",
        product: "Pro-аудит конверсии",
        customer: "client@example.com",
        id: auditId,
      },
      status: "completed",
      created_at: "2026-08-24T15:03:08Z",
      expires_at: "2026-08-24T15:33:08Z",
      transaction: {
        hash: "198ec1825bf746a6a06f9e1fd1eb8212",
        link: "https://tronscan.org/#/transaction/198ec1825bf746a6a06f9e1fd1eb8212",
        amount_usd: "19.00",
      },
    },
  };

  // Standard compact JSON signature
  const sig1 = createHmac("sha256", "other-key-secret")
    .update(JSON.stringify(unsigned))
    .digest("hex");
  const sig2 = createHmac("sha256", "sk_live_test_secret")
    .update(JSON.stringify(unsigned))
    .digest("hex");
  const signedPayload = JSON.stringify({
    ...unsigned,
    signatures: {
      KEY_ID_1: `sha256=${sig1}`,
      KEY_ID_2: `sha256=${sig2}`,
    },
  });

  assert.equal(hasPstSignatures(signedPayload), true);
  assert.equal(verifyPstSignatures(signedPayload, "sk_live_test_secret"), true);
  assert.equal(verifyPstSignatures(signedPayload, "sk_live_test_secret", "KEY_ID_2"), true);
  assert.equal(verifyPstSignatures(signedPayload, "sk_live_test_secret", "KEY_ID_1"), false);
  assert.equal(verifyPstSignatures(signedPayload, "wrong-secret"), false);

  // PHP json_encode() slash-escaped signature
  const phpSerialized = JSON.stringify(unsigned).replace(/\//g, "\\/");
  const phpSig = createHmac("sha256", "sk_live_test_secret").update(phpSerialized).digest("hex");
  const phpSignedPayload = JSON.stringify({
    ...unsigned,
    signatures: { KEY_ID_PHP: `sha256=${phpSig}` },
  });
  assert.equal(verifyPstSignatures(phpSignedPayload, "sk_live_test_secret"), true);

  // Parse PST webhook notice
  const parsed = readPaidNotice(signedPayload);
  assert.ok("notice" in parsed);
  if ("notice" in parsed) {
    assert.equal(parsed.notice.auditId, auditId);
    assert.equal(parsed.notice.amountCents, 1900);
    assert.equal(parsed.notice.currency, "usdt");
    assert.equal(parsed.notice.email, "client@example.com");
    assert.equal(parsed.notice.transactionId, "198ec1825bf746a6a06f9e1fd1eb8212");
  }

  // Non-final PST status is safely ignored
  const pending = readPaidNotice(
    JSON.stringify({
      data: { ...unsigned.data, status: "deposit_assigned" },
      signatures: { KEY_ID_2: `sha256=${sig2}` },
    }),
  );
  assert.ok("ignore" in pending);

  // Tampered payload rejected
  const tampered = JSON.stringify({
    data: { ...unsigned.data, amount: "1.00" },
    signatures: { KEY_ID_2: `sha256=${sig2}` },
  });
  assert.equal(verifyPstSignatures(tampered, "sk_live_test_secret"), false);
});

test("generic webhook signature rejects a mismatch and accepts the raw body", () => {
  const raw = '{"event":"payment.succeeded"}';
  const signature = createHmac("sha256", "secret").update(raw).digest("hex");
  assert.equal(verifyGenericSignature(raw, "deadbeef", "secret"), false);
  assert.equal(verifyGenericSignature(raw, signature, "secret"), true);
  assert.equal(verifyGenericSignature(raw + " ", signature, "secret"), false);
});

test("stripe signature helper accepts a fresh timestamp only", () => {
  const raw = '{"ok":true}';
  const stamp = "1700000000";
  const signature = createHmac("sha256", "whsec").update(`${stamp}.${raw}`).digest("hex");
  assert.equal(
    verifyStripeSignature(raw, `t=${stamp},v1=${signature}`, "whsec", 1700000000 * 1000),
    true,
  );
  assert.equal(verifyStripeSignature(raw, `t=${stamp},v1=00`, "whsec", 1700000000 * 1000), false);
  assert.equal(
    verifyStripeSignature(raw, `t=${stamp},v1=${signature}`, "whsec", 1700000000 * 1000 + 301_000),
    false,
  );
});

test("webhook notice ignores the wrong amount and maps a paid audit", () => {
  const cheap = readPaidNotice(
    JSON.stringify({
      event: "payment.succeeded",
      audit_id: auditId,
      payment_id: "pay_1",
      amount: 100,
      currency: "usd",
    }),
  );
  assert.ok("error" in cheap);

  const ok = readPaidNotice(
    JSON.stringify({
      event: "payment.success",
      event_id: "evt_1",
      audit_id: auditId,
      payment_id: "pay_1",
      amount: 19,
      currency: "USD",
      email: "client@example.com",
    }),
  );
  assert.ok("notice" in ok);
  if (!("notice" in ok)) return;
  assert.equal(ok.notice.amountCents, 1900);
  assert.equal(ok.notice.eventId, "evt_1");

  const pro = toProReport(
    {
      category_label: "B2B",
      predicted_conversion_rate: "2.0%",
      range_low: "1.5%",
      range_high: "5.7%",
      niche_median: "4.1%",
      versus_market: "ниже",
      band: "low",
      summary: "Коротко.",
      zones: [],
      paywall_hook: "Как раскрыть?",
    },
    {
      fixes: [
        {
          change: "Один призыв",
          pattern: "Начать бесплатно",
          expected_lift: "+8%",
          do_not: "Второй призыв",
        },
      ],
      antipatterns: ["Чат поверх первого экрана"],
      revenue_note: "Считается от визитов.",
    },
  );
  assert.equal(pro.unlocked_potential_cr, "5.7%");
  assert.equal(pro.action_items[0]?.title, "Один призыв");
  assert.equal(pro.ready_copy_formulas[0], "Начать бесплатно");
  assert.ok(pro.anti_patterns.some((line) => line.includes("Чат")));
});
