import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { createRequire } from "node:module";

const { trackingCodes, trackingCodePattern, receiptCode } = createRequire(import.meta.url)(
  "../src/features/store/tracking-code.ts",
);

test("short tracking codes are stable on retry and old receipts still match", () => {
  const codes = trackingCodes("test", "order");
  assert.equal(codes.current.length, 22);
  assert.equal(Buffer.from(codes.current, "base64url").length, 16);
  assert.deepEqual(trackingCodes("test", "order"), codes);
  assert.notEqual(trackingCodes("test", "other").current, codes.current);
  assert.equal(codes.legacy, createHmac("sha256", "test").update("store:order").digest("hex"));
  assert.match(codes.current, trackingCodePattern);
  assert.match(codes.legacy, trackingCodePattern);
  assert.doesNotMatch(codes.current.slice(1), trackingCodePattern);
  assert.doesNotMatch("!".repeat(22), trackingCodePattern);
});

const digest = value => createHash("sha256").update(value).digest("hex");

test("admin display matches only the original receipt, including older orders", () => {
  const codes = trackingCodes("test", "checkout");
  for (const code of [codes.current, codes.legacy]) {
    assert.equal(receiptCode("test", "checkout", digest(code)), code);
    assert.equal(receiptCode("changed", "checkout", digest(code)), null);
    assert.equal(receiptCode(undefined, "checkout", digest(code)), null);
  }
});

test("admin order search includes tracking numbers and exact receipt matches", async () => {
  const load = createRequire(import.meta.url);
  load.cache[load.resolve("../src/lib/prisma.ts")] = {
    exports: { prisma: { webOrder: { findFirst: async () => null } } },
  };
  load.cache[load.resolve("../src/features/store/transactions.ts")] = {
    exports: { hash: digest, buyerPhone: value => value },
  };
  const { orderFilter } = load("../src/features/store/order-search.ts");
  const codes = trackingCodes("test", "checkout");
  for (const code of [codes.current, codes.legacy]) {
    const filter = await orderFilter(" " + code + " ", "SAVE");
    assert.deepEqual(filter.coupon, { code: "SAVE" });
    assert.ok(filter.OR.some(row => row.tokenHash === digest(code)));
  }
  const filter = await orderFilter("ABC_123", "");
  assert.deepEqual(filter.OR.find(row => row.tracking).tracking, {
    contains: "ABC\\_123", mode: "insensitive",
  });
});
