import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { beginActivity, hasActivity, subscribeActivity } = createRequire(
  import.meta.url,
)("../src/hooks/activity.ts");

test("quick interactions finish without flashing progress", (ctx) => {
  ctx.mock.timers.enable({ apis: ["setTimeout"] });
  const done = beginActivity();
  ctx.mock.timers.tick(140);
  assert.equal(hasActivity(), false);
  done();
  ctx.mock.timers.tick(1000);
  assert.equal(hasActivity(), false);
});

test("concurrent actions release independently, even after a failed action", (ctx) => {
  ctx.mock.timers.enable({ apis: ["setTimeout"] });
  const changes = [];
  const unsubscribe = subscribeActivity(() => changes.push(hasActivity()));
  const save = beginActivity();
  ctx.mock.timers.tick(100);
  const navigate = beginActivity();
  ctx.mock.timers.tick(60);
  assert.equal(hasActivity(), true);
  save();
  save();
  assert.equal(hasActivity(), true);
  assert.throws(() => {
    try {
      throw new Error("cancelled");
    } finally {
      navigate();
    }
  });
  assert.equal(hasActivity(), false);
  unsubscribe();
  assert.deepEqual(changes, [true, false]);
});
