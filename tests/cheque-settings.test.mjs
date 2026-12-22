import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
const load = createRequire(import.meta.url);
const { defaults, policySchema } = load(
  "../src/features/cheques/settings-schema.ts",
);
test("day limits, unique reminders and real calendar dates", () => {
  const day = { name: "Holiday", date: "2028-02-29" };
  for (const patch of [
    { domestic: 0 },
    { abroad: -2 },
    { stale: 1.3 },
    { thresholds: [0] },
    { thresholds: [] },
    { thresholds: [3, 3] },
    { holidays: [day, day] },
    { holidays: [{ ...day, date: "2027-02-29" }] },
    { holidays: [{ ...day, name: " " }] },
    { ocr: "true" },
  ]) {
    assert.equal(
      policySchema.safeParse({ ...defaults, ...patch }).success,
      false,
    );
  }
  assert.deepEqual(
    policySchema.parse({ ...defaults, holidays: [day], thresholds: [1, 7, 3] })
      .thresholds,
    [7, 3, 1],
  );
});
test(
  "versioned policy, audit, explicit deadline update, OCR and reminder changes",
  { skip: process.env.CHEQUE_TEST_DB !== "1" },
  async (t) => {
    const url = new URL(process.env.DATABASE_URL);
    assert.equal(url.hostname, "127.0.0.1");
    assert.match(url.pathname, /^\/cheque_settings_test_/);
    const { prisma: db } = load("../src/lib/prisma.ts");
    t.after(async () => {
      await db.$disconnect();
      await globalThis.pool?.end();
    });
    const key = randomUUID();
    const actor = await db.admin.create({
      data: {
        name: key,
        email: key,
        password: "unused",
        role: { create: { name: key } },
      },
    });
    const customer = await db.customer.create({
      data: { name: key, nameNormalized: key, phone: key },
    });
    const mock = (path, exports) => {
      load.cache[load.resolve(path)] = { exports };
    };
    let allowed = false,
      manage = false;
    mock("next/cache", { revalidatePath() {} });
    mock("next/navigation", { useRouter: () => ({}) });
    mock("../src/lib/permissions.ts", {
      requirePermission: async (permission) => ({
        ok: allowed && permission === "SETTINGS_MANAGE",
        adminId: actor.id,
      }),
    });
    mock("../src/lib/features.ts", { hasFeature: async () => true });
    mock("../src/features/cheques/access.ts", {
      access: async () => ({ manage, id: actor.id }),
    });
    const { savePolicy, recalculate } = load(
      "../src/features/cheques/settings-actions.ts",
    );
    const { readPolicy, today, rules } = load(
      "../src/features/cheques/config.ts",
    );
    const { save } = load("../src/features/cheques/actions.ts");
    const { date, day } = load("../src/features/cheques/rules.ts");
    assert.deepEqual(await readPolicy(), { policy: defaults, version: 0 });
    assert.equal((await savePolicy(0, defaults)).error, "denied");
    allowed = true;
    assert.equal((await recalculate(0)).error, "denied");
    manage = true;
    const create = async (country = "MA") => {
      const form = new FormData();
      const reference = randomUUID();
      for (const [k, v] of Object.entries({
        op: "create",
        type: "RECEIVED",
        party: customer.id,
        number: key,
        amount: "90",
        bank: key,
        holder: key,
        beneficiary: key,
        location: key,
        branch: "",
        accountLast4: "",
        country,
        received: "",
        issueDate: "2026-01-01",
        planned: "",
        notes: "",
        reference,
      }))
        form.set(k, v);
      assert.equal(await save(form), true);
      return db.cheque.findUniqueOrThrow({ where: { reference } });
    };
    const original = await create();
    const deposited = await create();
    await db.cheque.update({
      where: { id: deposited.id },
      data: { status: "DEPOSITED" },
    });
    const policy = {
      domestic: 21,
      abroad: 61,
      thresholds: [5, 2],
      stale: 10,
      ocr: true,
      holidays: [{ name: "Local", date: "2026-01-22" }],
    };
    assert.equal(
      (await savePolicy(0, { ...policy, stale: -1 })).error,
      "invalid",
    );
    const results = await Promise.all([
      savePolicy(0, policy),
      savePolicy(0, policy),
    ]);
    assert.equal(results.filter((r) => r.version === 1).length, 1);
    assert.equal(
      await db.chequeSettingsChange.count({ where: { actorId: actor.id } }),
      6,
    );
    assert.deepEqual((await readPolicy()).policy, policy);
    assert.equal((await rules()).ocr, true);
    mock("../src/lib/cloudinary.ts", {});
    const { POST: upload } = load("../src/app/api/cheques/files/route.ts");
    const image = await load("sharp")({
      create: { width: 32, height: 32, channels: 3, background: "white" },
    })
      .png()
      .toBuffer();
    const scan = async () => {
      const body = new FormData();
      body.set("kind", "scan");
      body.set("file", new Blob([image], { type: "image/png" }), "test.png");
      return upload(
        new Request("http://localhost/api/cheques/files", {
          method: "POST",
          headers: { origin: "http://localhost", "content-length": "300" },
          body,
        }),
      );
    };
    const originalKey = process.env.DEEPSEEK_API_KEY;
    delete process.env.DEEPSEEK_API_KEY;
    t.after(() => {
      if (originalKey) process.env.DEEPSEEK_API_KEY = originalKey;
    });
    assert.equal((await scan()).status, 503);
    process.env.DEEPSEEK_API_KEY = "test-only";
    const provider = t.mock.method(globalThis, "fetch", async () =>
      Response.json({
        choices: [
          {
            message: {
              content: JSON.stringify({
                amount: 3500,
                number: "001234",
                holder: null,
                account: "ignored",
              }),
            },
          },
        ],
      }),
    );
    try {
      assert.deepEqual(await (await scan()).json(), {
        number: "001234",
        amount: "3500",
      });
      provider.mock.mockImplementation(
        async () => new Response(null, { status: 429 }),
      );
      assert.equal((await scan()).status, 429);
    } finally {
      provider.mock.restore();
      delete process.env.DEEPSEEK_API_KEY;
    }
    assert.equal(date((await create()).deadline), "2026-01-23");
    assert.equal(date((await create("FR")).deadline), "2026-03-03");
    const preview = await recalculate(1);
    assert.deepEqual(
      preview.batch.map((c) => c.id),
      [original.id],
    );
    const read = () =>
      db.cheque.findUniqueOrThrow({ where: { id: original.id } });
    assert.equal(date((await read()).deadline), "2026-01-21");
    assert.equal((await recalculate(1, "wrong")).error, "conflict");
    assert.equal((await recalculate(1, preview.token)).applied, 1);
    assert.equal(date((await read()).deadline), "2026-01-23");
    assert.equal(
      await db.chequeStatusHistory.count({
        where: { actorId: actor.id, reason: "DEADLINE" },
      }),
      1,
    );
    assert.equal((await recalculate(1, preview.token)).error, "conflict");
    const { POST } = load("../src/app/api/cheques/alerts/route.ts");
    process.env.CHEQUE_CRON_SECRET = key;
    const cron = () =>
      POST(
        new Request("http://localhost", {
          method: "POST",
          headers: { authorization: "Bearer " + key },
        }),
      );
    await db.cheque.update({
      where: { id: original.id },
      data: { deadline: new Date(+day(today()) + 3 * 86400000) },
    });
    const notices = () =>
      db.chequeAlert.count({ where: { chequeId: original.id, kind: "soon" } });
    await cron();
    assert.equal(await notices(), 0);
    assert.equal((await savePolicy(1, defaults)).version, 2);
    await cron();
    await cron();
    assert.equal(await notices(), 1);
    assert.equal((await rules()).ocr, false);
    assert.equal((await scan()).status, 403);
    assert.equal((await savePolicy(2, defaults)).version, 2);
    assert.equal(await db.chequeSettingsChange.count(), 12);
    const dictionaries = load("../src/i18n/dictionaries.ts").dictionaries;
    let locale = "ar";
    mock("../src/i18n/locale-provider.tsx", {
      useLocale: () => ({ locale, t: dictionaries[locale] }),
    });
    const { SettingsForm } = load("../src/features/cheques/settings-form.tsx");
    for (locale of ["ar", "fr", "en"]) {
      const html = renderToStaticMarkup(
        createElement(SettingsForm, {
          initial: await readPolicy(),
          canRecalculate: true,
        }),
      );
      assert.ok(html.includes(dictionaries[locale].chequeSettings.save));
      assert.ok(html.includes('type="date"'));
    }
  },
);
