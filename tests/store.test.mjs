import { createRequire } from "node:module";
const load = createRequire(import.meta.url);
const { test } = load("node:test");
const assert = load("node:assert/strict");
const { randomUUID } = load("node:crypto");
const { Client } = load("pg");
const { readFileSync } = load("node:fs");
const mock = (p, exports) => {
  load.cache[load.resolve(p)] = { exports };
};
mock("server-only", {});
const { config, initial, theme, url, emptyListing } = load(
  "../src/features/store/config.ts",
);
const { withDefaults, resolveFeatures } = load("../src/lib/feature-catalog.ts");
test("store is opt-in for every type and independently overridable", () => {
  assert.equal(withDefaults({}).ECOMMERCE, false);
  assert.equal(
    resolveFeatures({ ECOMMERCE: true }, { ECOMMERCE: false }).ECOMMERCE,
    false,
  );
  assert.equal(resolveFeatures({}, { ECOMMERCE: true }).ECOMMERCE, true);
});
test("themes validate and unsafe links and CSS values fail", () => {
  for (const name of ["classic", "premium", "modern", "minimal"])
    config.parse({ ...initial(), ...theme(name) });
  for (const href of [
    "javascript:alert(1)",
    "//invalid",
    "/\\evil",
    "data:text/html,foo",
  ])
    assert.equal(url.safeParse(href).success, false);
  const c = initial();
  c.colors.text = "url(//invalid)";
  assert.equal(config.safeParse(c).success, false);
});
test(
  "PostgreSQL checkout, publication, concurrency and invoice lifecycle",
  { skip: !process.env.STORE_TEST_DATABASE_URL },
  async (ctx) => {
    const u = new URL(process.env.STORE_TEST_DATABASE_URL);
    assert.ok(
      ["localhost", "127.0.0.1"].includes(u.hostname) &&
        u.pathname.startsWith("/store_test_"),
    );
    process.env.DATABASE_URL = u.href;
    process.env.AUTH_SECRET = randomUUID();
    const pg = new Client({ connectionString: u.href });
    await pg.connect();
    try {
      assert.equal(
        (
          await pg.query(
            "select count(*) from pg_tables where schemaname='public'",
          )
        ).rows[0].count,
        "0",
      );
      await pg.query(readFileSync(process.env.STORE_TEST_BASE_SQL, "utf8"));
      await pg.query(
        `INSERT INTO "BusinessTypeDef"(id,key,name,"updatedAt") VALUES ('existing','RETAIL','Existing',now())`,
      );
      await pg.query(
        readFileSync(
          "prisma/migrations/20261216000000_online_store/migration.sql",
          "utf8",
        ),
      );
      for (const migration of ["20261225120000_couriers", "20261225140000_staff_delivery", "20261225160000_store_accounts", "20261225170000_store_messages"]) {
        await pg.query(readFileSync("prisma/migrations/" + migration + "/migration.sql", "utf8"));
      }
    } finally {
      await pg.end();
    }
    const { prisma: db } = load("../src/lib/prisma.ts");
    ctx.after(() => db.$disconnect());
    const { liveStore, catalog, saveConfig } = load(
      "../src/features/store/service.ts",
    );
    const { place, changeStage, expire } = load(
      "../src/features/store/transactions.ts",
    );
    const c = initial("Fixture");
    c.fee = 12;
    c.zones = [{ city: "Test", region: "", fee: 6, restricted: false }];
    const role = await db.role.create({
      data: { name: "test", isFullAccess: false },
    });
    const admin = await db.admin.create({
      data: {
        name: "test",
        email: "test@example.invalid",
        password: "disabled",
        roleId: role.id,
      },
    });
    const { getEffectivePermissions } = load("../src/lib/permissions.ts");
    assert.equal(
      (await getEffectivePermissions(admin.id)).has("ECOMMERCE_MANAGE"),
      false,
    );
    await db.rolePermission.create({
      data: { roleId: role.id, permission: "ECOMMERCE_VIEW" },
    });
    assert.equal(
      (await getEffectivePermissions(admin.id)).has("ECOMMERCE_VIEW"),
      true,
    );
    await saveConfig(c, 0, "publish");
    assert.equal(await liveStore(), null);
    await db.featureOverride.create({
      data: { key: "ECOMMERCE", enabled: true },
    });
    assert.equal((await liveStore()).name.fr, "Fixture");
    await saveConfig(initial("Draft only"), 1, "draft");
    assert.equal((await liveStore()).name.fr, "Fixture");
    await assert.rejects(saveConfig(c, 1, "publish"));
    const p = await db.product.create({
      data: {
        name: "Test SKU",
        sku: "Test",
        slug: "test",
        price1: 20,
        price2: 100,
        purchasePrice: 8,
        quantity: 2,
        category: { create: { name: "category", slug: "category" } },
        listing: { create: { slug: "test", content: emptyListing } },
      },
    });
    const stock = async () =>
      Number(
        (await db.product.findUniqueOrThrow({ where: { id: p.id } })).quantity,
      );
    assert.equal((await catalog(c, "fr")).length, 0);
    await db.storeListing.update({
      where: { productId: p.id },
      data: { visible: true },
    });
    const [item] = await catalog(c, "en");
    assert.equal(item.price, 20);
    for (const key of ["price1", "price2", "price3", "purchasePrice", "sku"])
      assert.ok(!(key in item));
    const input = {
      requestId: randomUUID(),
      name: "Test Buyer",
      phone: "0600000001",
      locale: "fr",
      city: "Test",
      address: "Test",
      delivery: "delivery",
      method: "cod",
      items: [{ id: p.id, quantity: 1, options: [] }],
      total: 0,
    };
    await assert.rejects(place({ ...input, items: [] }));
    await assert.rejects(
      place({ ...input, items: [{ ...input.items[0], quantity: 3 }] }),
    );
    const { summary, quote } = await place(input);
    assert.equal(summary.total, "26.00");
    const tierTwo = await catalog({ ...c, tier: "price2" }, "en");
    assert.equal(tierTwo[0].price, 100);
    assert.equal((await catalog({ ...c, tier: "custom" }, "en")).length, 0);
    const testPricing = async (price, expected) => {
      await db.storeListing.update({
        where: { productId: p.id },
        data: { price },
      });
      assert.equal((await catalog(c, "en"))[0].price, expected);
      assert.equal((await place(input)).summary.subtotal, expected.toFixed(2));
    };
    await testPricing(12.35, 12.35);
    await db.product.update({ where: { id: p.id }, data: { price1: 9.2 } });
    await testPricing(12.35, 12.35);
    await testPricing(null, 9.2);
    await db.product.update({ where: { id: p.id }, data: { price1: 20 } });
    assert.equal((await place(input)).summary.subtotal, "20.00");
    await assert.rejects(place(input, "tampered"));
    const pair = await Promise.all([place(input, quote), place(input, quote)]);
    assert.equal(pair[0].token, pair[1].token);
    assert.equal(await stock(), 1);
    const where = { requestId: input.requestId };
    const { orderId } = await db.webOrder.findUniqueOrThrow({ where });
    await changeStage(orderId, "CANCELLED");
    await changeStage(orderId, "CANCELLED");
    assert.equal(await stock(), 2);
    input.requestId = randomUUID();
    await place(input, (await place(input)).quote);
    await db.webOrder.update({
      where: { requestId: input.requestId },
      data: { expires: new Date(0) },
    });
    assert.equal(await expire(), 1);
    assert.equal(await expire(), 0);
    assert.equal(await stock(), 2);
    await db.storeCoupon.create({
      data: {
        code: "ONE",
        kind: "percentage",
        value: 10,
        minimum: 0,
        maximum: 1,
      },
    });
    await db.storeCoupon.create({
      data: { code: "SHIP", kind: "shipping", value: 0, minimum: 0 },
    });
    const free = { ...input, requestId: randomUUID(), coupon: "SHIP" };
    const freeOrder = await place(free);
    assert.equal(freeOrder.summary.total, "20.00");
    await place(free, freeOrder.quote);
    const redeemed = await db.webOrder.findUniqueOrThrow({
      where: { requestId: free.requestId },
    });
    assert.equal(redeemed.address.shippingBeforeCoupon, "6.00");
    await changeStage(redeemed.orderId, "CANCELLED");
    const history = await db.storeCoupon.findUniqueOrThrow({
      where: { code: "SHIP" },
      include: {
        _count: { select: { orders: { where: { releasedAt: null } } } },
        orders: { include: { order: true } },
      },
    });
    assert.equal(history._count.orders, 0);
    assert.equal(history.orders.length, 1);
    assert.equal(history.orders[0].order.customerPhone, input.phone);
    assert.equal(history.orders[0].stage, "CANCELLED");
    const offerings = await Promise.all(
      [1, 2].map(async () => {
        const row = { ...input, coupon: "ONE", requestId: randomUUID() };
        return [row, (await place(row)).quote];
      }),
    );
    const attempts = await Promise.allSettled(
      offerings.map(([row, quote]) => place(row, quote)),
    );
    assert.equal(attempts.filter((r) => r.status === "fulfilled").length, 1);
    const held = await db.webOrder.findFirstOrThrow({
      where: { stage: "PENDING" },
    });
    const uses = await db.webOrder.findMany({
      where: { coupon: { code: "ONE" } },
      include: { order: { include: { items: true } } },
    });
    assert.equal(uses.length, 1);
    assert.equal(uses[0].order.customerName, input.name);
    assert.equal(uses[0].discount.toFixed(2), "2.00");
    assert.equal(uses[0].order.items[0].price.toFixed(2), "20.00");
    assert.equal(uses[0].order.total.toFixed(2), "24.00");
    const { orderFilter } = load("../src/features/store/order-search.ts");
    const matches = async (term, code = "") =>
      db.webOrder.findMany({
        where: await orderFilter(term, code),
        select: { orderId: true },
      });
    const exactOrder = [{ orderId: held.orderId }];
    const number = uses[0].order.orderNumber;
    await db.order.update({
      where: { id: orderId },
      data: { customerName: number + " extra" },
    });
    assert.deepEqual(
      await matches(" " + number.toLowerCase() + " "),
      exactOrder,
    );
    assert.deepEqual(await matches(number, "SHIP"), []);
    assert.deepEqual(await matches("test buyer", "ONE"), exactOrder);
    assert.deepEqual(await matches("+212 600000001", "ONE"), exactOrder);
    assert.deepEqual(await matches("one"), exactOrder);
    assert.deepEqual(await matches("", "ONE"), exactOrder);
    for (const term of ["%", "_", "\\", "missing-order"])
      assert.deepEqual(await matches(term), []);
    await changeStage(held.orderId, "CONFIRMED");
    const { reviseOrder } = load("../src/features/store/transactions.ts");
    const second = await db.product.create({
      data: {
        name: "Extra",
        sku: "Extra",
        slug: "extra",
        categoryId: p.categoryId,
        price1: 5,
        purchasePrice: 1,
        quantity: 4,
        listing: {
          create: { slug: "extra", visible: true, content: emptyListing },
        },
      },
    });
    const current = async () =>
      (
        await db.order.findUniqueOrThrow({ where: { id: held.orderId } })
      ).updatedAt.toISOString();
    const change = {
      orderId: held.orderId,
      version: await current(),
      notes: "Example",
      items: [
        { ...input.items[0], quantity: 2 },
        { id: second.id, quantity: 2, options: [] },
      ],
    };
    const preview = await reviseOrder(change, "en");
    assert.equal(preview.summary.total, "51.00");
    assert.equal(preview.summary.discount, "5.00");
    assert.equal(await stock(), 1);
    await assert.rejects(reviseOrder({ ...change, items: [] }, "en"));
    await assert.rejects(
      reviseOrder(
        { ...change, items: [{ ...input.items[0], quantity: 3 }] },
        "en",
      ),
    );
    await assert.rejects(
      reviseOrder({ ...change, quote: "x".repeat(64) }, "en"),
    );
    await reviseOrder({ ...change, quote: preview.quote }, "en");
    assert.equal(await stock(), 0);
    await assert.rejects(
      reviseOrder({ ...change, quote: preview.quote }, "en"),
    );
    const restore = { ...change, version: await current(), items: input.items };
    const back = await reviseOrder(restore, "en");
    await reviseOrder({ ...restore, quote: back.quote }, "en");
    assert.equal(await stock(), 1);
    assert.equal(
      Number(
        (await db.product.findUniqueOrThrow({ where: { id: second.id } }))
          .quantity,
      ),
      4,
    );
    assert.equal(back.summary.total, "24.00");
    mock("../src/lib/permissions.ts", {
      requirePermission: async () => ({ ok: true, adminId: admin.id }),
      hasPermission: async () => true,
    });
    mock("../src/i18n/server.ts", {
      getDictionary: async () => load("../src/i18n/en.ts").en,
      getLocale: async () => "en",
    });
    mock("next/cache", { revalidatePath: () => {} });
    const { getOrCreateInvoiceForOrder } = load(
      "../src/features/invoices/actions.ts",
    );
    const invoices = await Promise.all(
      [1, 2].map(() =>
        getOrCreateInvoiceForOrder(held.orderId, {
          payments: [],
          language: "EN",
          redirect: false,
        }),
      ),
    );
    assert.ok(invoices[0].invoiceId, JSON.stringify(invoices));
    assert.equal(invoices[1].invoiceId, invoices[0].invoiceId);
    assert.equal(await stock(), 1);
    const invoice = await db.invoice.findUniqueOrThrow({
      where: { orderId: held.orderId },
      include: { items: true },
    });
    assert.equal(invoice.paymentStatus, "UNPAID");
    assert.equal(Number(invoice.total), 24);
    assert.equal(
      invoice.items.reduce(
        (v, r) => v + Number(r.unitPrice) * Number(r.quantity),
        0,
      ),
      24,
    );
    await assert.rejects(changeStage(held.orderId, "CANCELLED"));
    await assert.rejects(
      reviseOrder({ ...restore, version: await current() }, "en"),
    );
    const { recordPayment } = load("../src/features/invoices/actions.ts");
    const payments = await Promise.all(
      [1, 2].map(() =>
        recordPayment(invoice.id, {
          method: "CASH",
          amount: 10,
          expectedPaid: "0.00",
        }),
      ),
    );
    assert.equal(payments.filter((p) => p.success).length, 1);
    assert.equal(
      (await db.invoice.findUniqueOrThrow({ where: { id: invoice.id } }))
        .paymentStatus,
      "PARTIALLY_PAID",
    );
    assert.ok(
      (
        await recordPayment(invoice.id, {
          method: "CASH",
          amount: 15,
          expectedPaid: "10.00",
        })
      ).error,
    );
    assert.ok(
      (
        await recordPayment(invoice.id, {
          method: "CASH",
          amount: 14,
          expectedPaid: "10.00",
        })
      ).success,
    );
    assert.equal(
      (await db.invoice.findUniqueOrThrow({ where: { id: invoice.id } }))
        .paymentStatus,
      "PAID",
    );
    assert.equal(
      await db.payment.count({ where: { invoiceId: invoice.id } }),
      2,
    );
    const fresh = {
      ...input,
      requestId: randomUUID(),
      items: [{ id: second.id, quantity: 1, options: [] }],
    };
    await place(fresh, (await place(fresh)).quote);
    const other = await db.webOrder.findUniqueOrThrow({
      where: { requestId: fresh.requestId },
    });
    await changeStage(other.orderId, "CONFIRMED");
    const version = (
      await db.order.findUniqueOrThrow({ where: { id: other.orderId } })
    ).updatedAt.toISOString();
    const capture = () =>
      getOrCreateInvoiceForOrder(other.orderId, {
        language: "EN",
        redirect: false,
        expectedOrderVersion: version,
        payments: [{ method: "CASH", amount: 11 }],
      });
    const firstPayments = await Promise.all([capture(), capture()]);
    assert.equal(firstPayments.filter((r) => r.success).length, 1);
    const otherInvoice = await db.invoice.findUniqueOrThrow({
      where: { orderId: other.orderId },
      include: { payments: true },
    });
    assert.equal(otherInvoice.paymentStatus, "PAID");
    assert.equal(otherInvoice.payments.length, 1);
    assert.equal(
      Number(
        (await db.product.findUniqueOrThrow({ where: { id: second.id } }))
          .quantity,
      ),
      3,
    );
    input.requestId = randomUUID();
    const q = await place(input);
    await db.featureOverride.create({
      data: { key: "RETAIL_CAISSE", enabled: true },
    });
    const { createPosSale } = load("../src/features/pos/actions.ts");
    const sale = () =>
      createPosSale({
        customerId: invoice.customerId,
        language: "EN",
        saleToken: randomUUID(),
        items: [{ productId: p.id, quantity: 1 }],
        payment: { method: "CASH", amount: 20 },
      });
    const race = await Promise.allSettled([
      sale().then((result) => {
        if (!result.success) throw Error(result.error);
      }),
      place(input, q.quote),
    ]);
    assert.equal(race.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal(await stock(), 0);
    assert.ok((await sale()).error);
    await db.product.update({ where: { id: p.id }, data: { quantity: 1 } });
    assert.ok((await sale()).success);
    const { applyTemplate } = load("../src/features/store/config.ts");
    const original = initial("Draft only");
    const changed = applyTemplate(original, "premium", true);
    await saveConfig(changed, 2, "draft", original);
    assert.equal((await liveStore()).name.fr, "Fixture");
    const backup = await db.storeRevision.findFirst({
      where: { storeId: "main" },
      orderBy: { createdAt: "desc" },
    });
    assert.deepEqual(config.parse(backup.config), original);
    await saveConfig(changed, 3, "publish");
    assert.equal((await liveStore()).template, "premium");
    await saveConfig(config.parse(backup.config), 4, "draft");
    assert.equal((await liveStore()).template, "premium");
    await saveConfig(c, 5, "unpublish");
    assert.equal(await liveStore(), null);
    await assert.rejects(place({ ...input, requestId: randomUUID() }));
  },
);
