import test from "node:test";
import assert from "node:assert/strict";
import { isPrivateIp, parsePublicHttpUrl, assertPublicDestination, safePageLimit } from "../src/safety.mjs";

test("blocks private and local destinations", async () => {
  assert.equal(isPrivateIp("127.0.0.1"), true);
  assert.equal(isPrivateIp("10.20.30.40"), true);
  assert.equal(isPrivateIp("203.0.113.10"), true);
  assert.equal(isPrivateIp("::ffff:127.0.0.1"), true);
  assert.equal(isPrivateIp("8.8.8.8"), false);
  assert.throws(() => parsePublicHttpUrl("http://localhost"), /blocked/);
  await assert.rejects(() => assertPublicDestination("https://example.test", {
    lookup: async () => [{ address: "192.168.1.8", family: 4 }]
  }), /Blocked destination/);
});

test("accepts public http URLs and enforces page cap", async () => {
  const url = await assertPublicDestination("https://example.test/path#frag", {
    lookup: async () => [{ address: "93.184.216.34", family: 4 }]
  });
  assert.equal(url.href, "https://example.test/path");
  assert.equal(safePageLimit(1000), 50);
  assert.equal(safePageLimit(0), 10);
});
