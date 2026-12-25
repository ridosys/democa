import { createRequire } from "node:module";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";

const load = createRequire(import.meta.url);
function mock(module, exports) {
  load.cache[load.resolve(module)] = { exports };
}
const keys = new Map([
  ["a", randomUUID()],
  ["b", randomUUID()],
]);
let order;
const db = {
  $transaction: (run) => run(db),
  $queryRaw: (_sql, id, key) => (key && keys.get(id) === key ? [{ id }] : []),
  courier: { update: ({ where, data }) => keys.set(where.id, data.accessKey) },
  order: { update: () => {} },
  webOrder: {
    findUniqueOrThrow: () => order,
    update: ({ data }) => Object.assign(order, data),
  },
};
mock("server-only", {});
mock("../src/lib/permissions.ts", { hasPermission: () => true });
mock("next/cache", { revalidatePath: () => {} });
mock("../src/lib/prisma.ts", { prisma: db });
let ecommerce = true;
mock("../src/lib/features.ts", { hasFeature: () => ecommerce });
mock("../src/features/store/service.ts", { authorize: () => {} });
const { assignCourier, rotateCourier, advanceDelivery } = load(
  "../src/features/store/courier-actions.ts",
);
const pending = () => ({
  stage: "PENDING",
  address: { delivery: "delivery" },
  courierId: null,
});
test("confirm and assign, reject skipped steps, require invoice for delivery", async () => {
  order = pending();
  await assignCourier("1", "a", null);
  assert.equal(order.stage, "CONFIRMED");
  const advance = (stage) => advanceDelivery(keys.get("a"), "1", stage);
  await assert.rejects(advance("SHIPPED"));
  await assert.rejects(advance("CANCELLED"));
  await advance("PREPARING");
  await advance("SHIPPED");
  await assert.rejects(advance("DELIVERED"));
  order.consumedAt = new Date();
  await advance("DELIVERED");
  assert.equal(order.stage, "DELIVERED");
  await assert.rejects(assignCourier("1", "b", "a"));
});
test("rotation, reassignment and unassignment invalidate previous access", async () => {
  order = pending();
  await assignCourier("1", "a", null);
  const old = keys.get("a");
  await rotateCourier("a");
  await assert.rejects(advanceDelivery(old, "1", "PREPARING"));
  await advanceDelivery(keys.get("a"), "1", "PREPARING");
  await assignCourier("1", "b", "a");
  await assert.rejects(advanceDelivery(keys.get("a"), "1", "SHIPPED"));
  await assignCourier("1", null, "b");
  await assert.rejects(advanceDelivery(keys.get("b"), "1", "SHIPPED"));
});
test("pickup and expired orders cannot be assigned", async () => {
  order = pending();
  order.address.delivery = "pickup";
  await assert.rejects(assignCourier("1", "a", null));
  order = pending();
  order.expires = new Date(0);
  await assert.rejects(assignCourier("1", "a", null));
});

test("dashboard retail orders use the same courier key without ecommerce", async () => {
  ecommerce = false;
  const { assignStaffCourier } = load(
    "../src/features/store/courier-actions.ts",
  );
  const { createOrderSchema } = load("../src/features/orders/schema.ts");
  const data = createOrderSchema.parse({
    courierId: "a",
    customerId: "customer",
    items: [{ productId: "product", quantity: 1, price: 5 }],
  });
  assert.equal(data.courierId, "a");
  assert.equal(data.source, "STAFF");
  assert.equal(data.type, "RETAIL");
  const staff = { staffDelivery: null, invoice: null };
  db.order.findFirstOrThrow = ({ where }) => {
    assert.equal(where.source, "STAFF");
    assert.equal(where.type, "RETAIL");
    assert.equal(where.status.not, "CANCELLED");
    return staff;
  };
  db.staffDelivery = {
    upsert: ({ create, update }) => {
      if (staff.staffDelivery) Object.assign(staff.staffDelivery, update);
      else staff.staffDelivery = { ...create, stage: "CONFIRMED" };
    },
    update: ({ data }) => Object.assign(staff.staffDelivery, data),
  };
  const step = (courier, stage) =>
    advanceDelivery(keys.get(courier), "staff-order", stage, true);
  await assignStaffCourier("staff-order", "a", null);
  await assert.rejects(step("b", "PREPARING"));
  await assert.rejects(step("a", "SHIPPED"));
  await step("a", "PREPARING");
  await assignStaffCourier("staff-order", "b", "a");
  await assert.rejects(step("a", "SHIPPED"));
  await step("b", "SHIPPED");
  await assert.rejects(step("b", "DELIVERED"));
  staff.invoice = { id: "invoice" };
  await step("b", "DELIVERED");
  assert.equal(staff.staffDelivery.stage, "DELIVERED");
  await assert.rejects(assignStaffCourier("staff-order", "a", "b"));
});
