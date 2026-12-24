import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
const load = createRequire(import.meta.url);
const { fifo, deadline, date, moves, sum } = load(
  "../src/features/cheques/rules.ts",
);
const { resolveFeatures } = load("../src/lib/feature-catalog.ts");
test("opt in and admin override", () => {
  assert.equal(resolveFeatures({}, {}).CHEQUES, false);
  assert.equal(
    resolveFeatures({ CHEQUES: true }, { CHEQUES: false }).CHEQUES,
    false,
  );
  assert.equal(resolveFeatures({}, { CHEQUES: true }).CHEQUES, true);
});
test("presentation excludes issue date and skips a holiday followed by Sunday", () => {
  assert.equal(date(deadline("2026-01-01", 20, [])), "2026-01-21");
  assert.equal(date(deadline("2026-01-01", 60, [])), "2026-03-02");
  assert.equal(date(deadline("2026-01-04", 20, ["2026-01-24"])), "2026-01-26");
});
test("FIFO, partial balance, exact decimal sums and excess", () => {
  const rows = ["3500", "4500", "5000"].map((available, i) => ({
    available,
    id: String(i),
  }));
  assert.deepEqual(Object.values(fifo("10000", rows)), [
    "3500.00",
    "4500.00",
    "2000.00",
  ]);
  assert.equal(sum(Object.values(fifo("20000", rows))).toString(), "13000");
  assert.equal(sum(["0.10", "0.20"]).toString(), "0.3");
  assert.equal(moves.CANCELLED.length, 0);
  assert(!moves.RECEIVED.includes("CLEARED"));
});
test(
  "database lifecycle, mixed payments, reversal, concurrency, credit, supplier and access",
  { skip: process.env.CHEQUE_TEST_DB !== "1" },
  async (t) => {
    assert.equal(new URL(process.env.DATABASE_URL).hostname, "127.0.0.1");
    const { prisma: db } = load("../src/lib/prisma.ts");
    t.after(async () => {
      await db.$disconnect();
      await globalThis.pool?.end();
    });
    const id = randomUUID();
    const admin = await db.admin.create({
      data: {
        name: id,
        email: id,
        password: "unused",
        role: { create: { name: id } },
      },
    });
    const customer = await db.customer.create({
      data: { name: id, nameNormalized: id, phone: id },
    });
    const supplier = await db.supplier.create({ data: { name: id } });
    let user = { id: admin.id, manage: true, reverse: true };
    const mock = (p, exports) => {
      load.cache[load.resolve(p)] = { exports };
    };
    mock("../src/features/cheques/access.ts", { access: async () => user });
    mock("next/cache", { revalidatePath() {} });
    const { save } = load("../src/features/cheques/actions.ts");
    const send = (data) => {
      const form = new FormData();
      for (const [key, value] of Object.entries(data)) form.set(key, value);
      return save(form);
    };
    const invoice = (total, paid = 0) =>
      db.invoice.create({
        data: {
          invoiceNumber: randomUUID(),
          customerId: customer.id,
          customerName: id,
          customerPhone: id,
          total,
          paidAmount: paid,
          paymentStatus: paid ? "PARTIALLY_PAID" : "UNPAID",
          payments: { create: paid ? [{ method: "CASH", amount: paid }] : [] },
        },
      });
    const a = await invoice(10000, 3000),
      b = await invoice(1000);
    const input = {
      op: "create",
      type: "RECEIVED",
      party: customer.id,
      number: "1",
      amount: "8500",
      bank: id,
      holder: id,
      branch: "",
      beneficiary: id,
      country: "MA",
      location: id,
      accountLast4: "",
      received: "",
      issueDate: "2026-01-01",
      planned: "",
      notes: "",
      reference: randomUUID(),
      ["alloc." + a.id]: "7000",
      ["alloc." + b.id]: "1000",
    };
    user.manage = false;
    assert.equal(await send(input), false);
    user.manage = true;
    assert.equal(await send({ ...input, party: "missing" }), false);
    assert.equal(await send({ ...input, amount: "7999" }), false);
    mock("../src/lib/cloudinary.ts", {});
    const cloud = load("cloudinary").v2;
    const asset = "cheques/" + randomUUID();
    const originalUpload = cloud.uploader.upload;
    cloud.uploader.upload = async (data, options) => {
      assert.match(data, /^data:image\/jpeg;base64,/);
      assert.equal(options.type, "authenticated");
      return { public_id: asset };
    };
    try {
      const bytes = await load("sharp")({
        create: { width: 40, height: 20, channels: 3, background: "white" },
      }).png().toBuffer();
      const front = new File([bytes], "front.png", { type: "image/png" });
      assert.equal(await send({ ...input, front }), true);
    } finally {
      cloud.uploader.upload = originalUpload;
    }
    assert.equal(await send(input), false);
    const read = (reference) =>
      db.cheque.findUniqueOrThrow({ where: { reference } });
    const c = await read(input.reference);
    const photo = await db.chequeAttachment.findUniqueOrThrow({ where: { asset } });
    assert.equal(photo.chequeId, c.id);
    assert.equal(photo.kind, "front");
    const move = (op, version, cheque = c) =>
      send({ op, id: cheque.id, version, reason: "test" });
    const paid = async () =>
      String((await db.invoice.findUnique({ where: { id: a.id } })).paidAmount);
    assert.equal(await paid(), "3000");
    assert.equal(await move("CLEARED", 0), false);
    assert.equal(await send({ op: "DEPOSITED", id: c.id, version: 0 }), true);
    await assert.rejects(
      db.invoice.update({ where: { id: a.id }, data: { paidAmount: 3100 } }),
    );
    assert.deepEqual(
      (await Promise.all([move("CLEARED", 1), move("CLEARED", 1)])).sort(),
      [false, true],
    );
    assert.equal(await paid(), "10000");
    const credit = async () =>
      String(
        (await db.customer.findUnique({ where: { id: customer.id } })).balance,
      );
    assert.equal(await credit(), "500");
    const payment = await db.payment.findFirstOrThrow({
      where: { invoiceId: a.id, method: "CHEQUE" },
    });
    await assert.rejects(db.payment.delete({ where: { id: payment.id } }));
    user.reverse = false;
    assert.equal(await move("BOUNCED", 2), false);
    user.reverse = true;
    assert.equal(await move("BOUNCED", 2), true);
    assert.equal(await paid(), "3000");
    assert.equal(await credit(), "0");
    assert.equal(await move("DEPOSITED", 3), true);
    assert.equal(await move("BOUNCED", 4), true);
    assert.equal(await move("CANCELLED", 5), true);
    const one = { ...input, reference: randomUUID() },
      two = { ...input, reference: randomUUID() };
    assert.deepEqual((await Promise.all([send(one), send(two)])).sort(), [
      false,
      true,
    ]);
    const purchase = await db.purchaseOrder.create({
      data: {
        orderNumber: id,
        supplierId: supplier.id,
        status: "RECEIVED",
        total: 800,
      },
    });
    const outgoing = {
      ...input,
      type: "ISSUED",
      party: supplier.id,
      reference: randomUUID(),
      amount: "600",
      ["alloc." + a.id]: "",
      ["alloc." + b.id]: "",
      ["alloc." + purchase.id]: "600",
    };
    assert.equal(await send(outgoing), true);
    assert.equal(
      await move("CLEARED", 0, await read(outgoing.reference)),
      true,
    );
    assert.equal(
      (await db.purchaseOrder.findUnique({ where: { id: purchase.id } }))
        .paymentStatus,
      "PARTIALLY_PAID",
    );
    const other = await db.customer.create({
      data: { name: "other", nameNormalized: "other", phone: id + "2" },
    });
    const otherDoc = await invoice(70);
    const next = {
      ...input,
      amount: "40",
      reference: randomUUID(),
      ["alloc." + a.id]: "",
      ["alloc." + b.id]: "",
      ["alloc." + otherDoc.id]: "40",
    };
    assert.equal(await send({ ...next, party: other.id }), false);
    assert.equal(await send(next), true);
    assert.equal(await send({ ...next, reference: randomUUID() }), false);
    assert.equal(
      await send({
        ...next,
        amount: "30",
        reference: randomUUID(),
        ["alloc." + otherDoc.id]: "30",
      }),
      true,
    );
    const { report } = load("../src/features/cheques/reports.ts");
    const { labels } = load("../src/features/cheques/labels.ts");
    const list = await report(
      { q: outgoing.reference, status: "CLEARED" },
      labels("en"),
      1,
      25,
    );
    const withImage = await report({ q: input.reference }, labels("en"), 1, 25);
    assert.equal(withImage[0].imageUrl, "/api/cheques/files?id=" + photo.id);
    assert.equal(list[0].imageUrl, null);
    assert.equal(list.length, 1);
    assert.equal(list[0].values[9], "600.00");
    mock("server-only", {});
    mock("../src/lib/permissions.ts", {
      hasPermission: async () => true,
      requirePermission: async () => ({ ok: true, adminId: admin.id }),
    });
    mock("../src/lib/features.ts", {
      requireFeatureForAction: async () => ({ ok: true }),
      hasFeature: async () => true,
    });
    let locale = "en";
    mock("../src/i18n/server.ts", {
      getLocale: async () => locale,
      getDictionary: async () => load("../src/i18n/en.ts").en,
    });
    const { createPosSale } = load("../src/features/pos/actions.ts");
    const product = await db.product.create({
      data: {
        sku: id,
        slug: id,
        name: id,
        category: { create: { name: id, slug: id } },
        quantity: 3,
        price1: 100,
      },
    });
    const sale = {
      customerId: customer.id,
      saleToken: randomUUID(),
      language: "EN",
      items: [{ productId: product.id, quantity: 1 }],
      payment: { method: "CASH", amount: 30 },
      cheque: {
        ...input,
        customerId: customer.id,
        id: "",
        reference: randomUUID(),
        amount: "70",
      },
    };
    const result = await createPosSale(sale);
    assert.ok(result.success, JSON.stringify(result));
    assert.equal((await createPosSale(sale)).invoiceId, result.invoiceId);
    const posInvoice = await db.invoice.findUniqueOrThrow({
      where: { id: result.invoiceId },
      include: { chequeAllocations: true },
    });
    assert.equal(posInvoice.paymentStatus, "PARTIALLY_PAID");
    assert.equal(String(posInvoice.paidAmount), "30");
    assert.equal(String(posInvoice.chequeAllocations[0].amount), "70");
    const rejected = await createPosSale({
      ...sale,
      saleToken: randomUUID(),
      cheque: { ...sale.cheque, reference: randomUUID(), amount: "71" },
    });
    assert.ok(rejected.error);
    assert.equal(
      String(
        (await db.product.findUnique({ where: { id: product.id } })).quantity,
      ),
      "2",
    );
    const card = await createPosSale({
      ...sale,
      saleToken: randomUUID(),
      payment: { method: "BANK_CARD", amount: 100 },
      cheque: undefined,
    });
    assert.equal(card.paid, 100);
    const future = await invoice(2000);
    const advance = {
      ...input,
      amount: "2000",
      reference: randomUUID(),
      ["alloc." + a.id]: "",
      ["alloc." + b.id]: "",
    };
    assert.equal(await send(advance), true);
    const received = await read(advance.reference);
    assert.equal(await move("DEPOSITED", 0, received), true);
    assert.equal(await move("CLEARED", 1, received), true);
    assert.equal(await credit(), "2000");
    const { recordPayment } = load("../src/features/invoices/actions.ts");
    const spend = await recordPayment(future.id, {
      method: "BALANCE",
      amount: 2000,
    });
    assert.equal(spend.success, true, JSON.stringify(spend));
    assert.equal(await credit(), "0");
    const receipt = await read(sale.cheque.reference);
    assert.equal(await move("DEPOSITED", 0, receipt), true);
    assert.equal(await move("BOUNCED", 1, receipt), true);
    assert.equal(await move("DEPOSITED", 2, receipt), true);
    assert.equal(
      await send({
        id: receipt.id,
        version: 3,
        op: "edit",
        planned: "",
        notes: "",
        bankAccount: "Settlement",
        ["alloc." + result.invoiceId]: "70",
      }),
      true,
    );
    assert.equal(await move("CLEARED", 4, receipt), true);
    assert.equal(
      (await db.invoice.findUnique({ where: { id: result.invoiceId } }))
        .paymentStatus,
      "PAID",
    );
    const { dictionaries } = load("../src/i18n/dictionaries.ts");
    mock("../src/i18n/locale-provider.tsx", { useLocale: () => ({ locale, t: dictionaries[locale] }) });
    mock("next/navigation", { useRouter: () => ({}) });
    const { renderToStaticMarkup } = load("react-dom/server");
    const dashboard = load(
      "../src/app/(dashboard)/dashboard/cheques/page.tsx",
    ).default;
    const detail = load(
      "../src/app/(dashboard)/dashboard/cheques/[id]/page.tsx",
    ).default;
    const { Register } = load("../src/features/cheques/register.tsx");
    for (locale of ["ar", "fr", "en"]) {
      const markup = renderToStaticMarkup(
        await dashboard({
          searchParams: Promise.resolve({ q: receipt.reference }),
        }),
      );
      assert.ok(markup.includes(labels(locale).title));
      assert.ok(markup.includes(receipt.reference));
      const form = renderToStaticMarkup(
        await Register({ q: { new: "RECEIVED", party: customer.id } }),
      );
      assert.ok(form.includes(labels(locale).fifo));
      assert.ok(form.includes(dictionaries[locale].customers.addButton));
      const issued = renderToStaticMarkup(await Register({ q: { new: "ISSUED" } }));
      assert.ok(issued.includes(dictionaries[locale].suppliers.addButton));
      const page = renderToStaticMarkup(
        await detail({ params: Promise.resolve({ id: receipt.id }) }),
      );
      assert.ok(page.includes(labels(locale).history));
      assert.ok(page.includes("Settlement"));
    }
    const { POST } = load("../src/app/api/cheques/alerts/route.ts");
    process.env.CHEQUE_CRON_SECRET = randomUUID();
    const cron = () =>
      POST(
        new Request("http://localhost", {
          method: "POST",
          headers: {
            authorization: "Bearer " + process.env.CHEQUE_CRON_SECRET,
          },
        }),
      );
    assert.equal((await POST(new Request("http://localhost"))).status, 403);
    await cron();
    assert.equal((await (await cron()).json()).count, 0);
  },
);

test("party search handles names, formatted numbers and combined queries", () => {
  const { matchesParty } = load("../src/features/cheques/party-search.ts");
  const person = { name: "أحمد سالم", phone: "06 12-34 56 78" };
  assert.ok(matchesParty(person, "احمد"));
  assert.ok(matchesParty(person, "٠٦١٢٣٤"));
  assert.ok(matchesParty(person, "سالم 06 12"));
  assert.equal(matchesParty(person, "بكر 0612"), false);
  assert.ok(matchesParty({ name: "Café Bleu", phone: null }, "cafe"));
  assert.equal(matchesParty({ name: "Café Bleu", phone: null }, "123"), false);
});
