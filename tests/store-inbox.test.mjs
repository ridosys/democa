import { createRequire } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const load = createRequire(import.meta.url);
const stub = (path, exports) => {
  load.cache[load.resolve(path)] = { exports };
};
let saved,
  changed,
  manager = false,
  hits = 0;
const store = { deletedPages: [] };
stub("server-only", {});
stub("next/cache", { revalidatePath() {} });
stub("next/headers", { headers: async () => new Headers() });
stub("../src/features/store/service.ts", {
  liveStore: async () => store,
  authorize: async () => {
    if (!manager) throw Error("denied");
  },
});
stub("../src/features/store/transactions.ts", { hash: String });
stub("../src/lib/prisma.ts", {
  prisma: {
    storeThrottle: { upsert: async () => ({ count: ++hits }) },
    storeMessage: {
      createMany({ data, skipDuplicates }) {
        assert.equal(skipDuplicates, true);
        if (saved) return { count: 0 };
        saved = data[0];
        return { count: 1 };
      },
      count({ where }) {
        return Number(JSON.stringify(saved) === JSON.stringify(where));
      },
      updateMany({ where, data }) {
        if (where.status !== (changed ?? "UNREAD")) return { count: 0 };
        changed = data.status;
        return { count: 1 };
      },
    },
  },
});
const { submitContact } = load("../src/features/store/public-actions.ts");
const { changeMessageStatus } = load("../src/features/store/admin-actions.ts");

test("contact validation, duplicate retries, page visibility and throttling", async () => {
  const data = {
    requestId: randomUUID(),
    name: " Sam ",
    phone: "0600 000 000",
    email: "",
    subject: "delivery",
    message: "Hello",
    locale: "en",
  };
  for (const patch of [
    { phone: "xyz" },
    { subject: "bad" },
    { message: " " },
    { message: "x".repeat(1001) },
  ]) {
    assert.equal(await submitContact({ ...data, ...patch }), false);
  }
  assert.equal(hits, 0);
  store.deletedPages.push("contact");
  assert.equal(await submitContact(data), false);
  assert.equal(saved, undefined);
  store.deletedPages.pop();
  assert.equal(await submitContact(data), true);
  assert.deepEqual(saved, {
    ...data,
    name: "Sam",
    phone: "0600000000",
    email: null,
  });
  assert.equal(await submitContact(data), true);
  assert.equal(await submitContact({ ...data, message: "changed" }), false);
  hits = 5;
  assert.equal(await submitContact(data), false);
});

test("inbox updates require authorization and reject stale changes", async () => {
  const input = {
    id: "cm12345678901234567890123",
    previous: "UNREAD",
    status: "READ",
  };
  await assert.rejects(changeMessageStatus(input), /denied/);
  assert.equal(changed, undefined);
  manager = true;
  assert.equal(await changeMessageStatus(input), true);
  assert.equal(await changeMessageStatus(input), false);
  assert.equal(
    await changeMessageStatus({
      ...input,
      previous: "READ",
      status: "RESOLVED",
    }),
    true,
  );
});
