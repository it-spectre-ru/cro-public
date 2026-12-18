import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parsePstPublicOrderNotice, verifyPstSignatures } from "./payment-signature.ts";
import { PRO_AMOUNT_CENTS } from "../constants.ts";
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
  const parsed = parsePstPublicOrderNotice(unsigned.data);
  assert.ok("notice" in parsed);
  if ("notice" in parsed) {
    assert.equal(parsed.notice.auditId, auditId);
    assert.equal(parsed.notice.amountCents, PRO_AMOUNT_CENTS);
    assert.equal(parsed.notice.currency, "usdt");
    assert.equal(parsed.notice.email, "client@example.com");
    assert.equal(parsed.notice.transactionId, "198ec1825bf746a6a06f9e1fd1eb8212");
  }

  // Non-final PST status is safely ignored
  const pending = parsePstPublicOrderNotice({ ...unsigned.data, status: "deposit_assigned" });
  assert.ok("ignore" in pending);

  // Tampered payload rejected
  const tampered = JSON.stringify({
    data: { ...unsigned.data, amount: "1.00" },
    signatures: { KEY_ID_2: `sha256=${sig2}` },
  });
  assert.equal(verifyPstSignatures(tampered, "sk_live_test_secret"), false);
});

const completed = { status: "completed", meta: { id: auditId }, target_currency: "USDT" };
test("PST accepts exactly the Pro price with up to eight fractional digits", () => {
  for (const amount of [19, "19", "19.0", "19.00", "19.000000", "19.00000000"]) {
    const result = parsePstPublicOrderNotice({ ...completed, amount });
    assert.ok("notice" in result, String(amount));
    assert.equal(result.notice.amountCents, PRO_AMOUNT_CENTS);
  }
});
test("PST rejects fractional cents, excessive precision, wrong currency and malformed amounts", () => {
  for (const amount of [
    null,
    1900,
    "18.99999999",
    "19.00000001",
    "19.004",
    19.004,
    "19.000000000",
    "19.",
    "1.9e1",
    "19,00",
    "-19",
    "19.01",
  ]) {
    assert.ok("error" in parsePstPublicOrderNotice({ ...completed, amount }), String(amount));
  }
  assert.ok(
    "error" in
      parsePstPublicOrderNotice({ ...completed, amount: "19.000000", target_currency: "EUR" }),
  );
});

test("Pro report preserves the audit result and actionable copy", () => {
  const pro = toProReport(
    {
      category_label: "B2B",
      readiness_score: 40,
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
  assert.equal(pro.readiness_score, 40);
  assert.equal(pro.action_items[0]?.title, "Один призыв");
  assert.equal(pro.ready_copy_formulas[0], "Начать бесплатно");
  assert.ok(pro.anti_patterns.some((line) => line.includes("Чат")));
});
