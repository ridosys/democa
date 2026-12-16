import { createRequire } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
const { orderChanges, canReceiveOrders } = createRequire(import.meta.url)(
  "../src/features/store/order-alerts.ts",
);

test("order alerts require both read permissions and an enabled store feature", () => {
  assert.equal(canReceiveOrders(false, "full"), false);
  assert.equal(canReceiveOrders(true, "full"), true);
  for (const role of [[], ["ORDERS_VIEW"], ["ECOMMERCE_VIEW"]])
    assert.equal(canReceiveOrders(true, new Set(role)), false);
  assert.equal(
    canReceiveOrders(true, new Set(["ORDERS_VIEW", "ECOMMERCE_VIEW"])),
    true,
  );
});

test("notify every arrival once even if other orders leave at the same time", () => {
  assert.deepEqual(orderChanges(["a", "b"], ["b", "c"]), {
    arrivals: ["c"],
    resolved: ["a"],
  });
  assert.deepEqual(orderChanges(["b", "c"], ["c", "b"]), {
    arrivals: [],
    resolved: [],
  });
  assert.deepEqual(orderChanges(["b", "c"], ["b", "c", "d", "e"]), {
    arrivals: ["d", "e"],
    resolved: [],
  });
  assert.deepEqual(orderChanges(["b", "c"], []), {
    arrivals: [],
    resolved: ["b", "c"],
  });
});
