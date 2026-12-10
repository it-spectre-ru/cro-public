import assert from "node:assert/strict";
import test from "node:test";
import { decodeObfuscatedIp, isBlockedAddress, resolvePublicUrl } from "./ssrf.server.ts";

test("blocks private and reserved addresses", () => {
  for (const ip of [
    "127.0.0.1",
    "10.1.2.3",
    "192.168.0.10",
    "172.16.5.5",
    "169.254.169.254",
    "0.0.0.0",
    "100.64.0.1",
    "::1",
    "255.255.255.255",
  ]) {
    assert.equal(isBlockedAddress(ip), true, ip);
  }
  assert.equal(isBlockedAddress("1.1.1.1"), false);
  assert.equal(isBlockedAddress("8.8.8.8"), false);
});

test("decodes decimal loopback", () => {
  assert.equal(decodeObfuscatedIp("2130706433"), "127.0.0.1");
  assert.equal(isBlockedAddress(decodeObfuscatedIp("2130706433") ?? ""), true);
});

test("rejects non-https and local names", async () => {
  await assert.rejects(() => resolvePublicUrl("http://example.com"), /https/);
  await assert.rejects(() => resolvePublicUrl("https://localhost/admin"), /внутренн/);
  await assert.rejects(() => resolvePublicUrl("https://127.0.0.1/"), /внутренн/);
  await assert.rejects(() => resolvePublicUrl("https://192.168.1.1/"), /внутренн/);
  await assert.rejects(() => resolvePublicUrl("https://10.0.0.5/"), /внутренн/);
  await assert.rejects(() => resolvePublicUrl("https://2130706433/"), /внутренн/);
});

test("resolves a public host", async () => {
  const target = await resolvePublicUrl("https://example.com");
  assert.equal(target.url.hostname, "example.com");
  assert.equal(isBlockedAddress(target.address), false);
});
