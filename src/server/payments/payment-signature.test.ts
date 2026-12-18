import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import { verifyPstSignatures } from "./payment-signature.ts";

test("PST secret rotation accepts only signed data under the configured key ID", () => {
  const data = { amount: "19.00", status: "completed" };
  const digest = createHmac("sha256", "old").update(JSON.stringify({ data })).digest("hex");
  const signatures = { merchant: "sha256=" + digest };
  const body = JSON.stringify({ data, signatures });
  assert.ok(verifyPstSignatures(body, ["new", "old"], "merchant"));
  for (const invalid of [
    body.replace("19.00", "99.00"),
    "{",
    "null",
    JSON.stringify({ data, signatures: { merchant: [] } }),
  ]) {
    assert.equal(verifyPstSignatures(invalid, ["old"], "merchant"), false);
  }
  assert.equal(verifyPstSignatures(body, ["old"], "other"), false);
  assert.equal(verifyPstSignatures(body, ["new", " "], "merchant"), false);
});
