import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { reminders, reminderFilter } = createRequire(import.meta.url)(
  "../src/features/cheques/reminders.ts",
);
const cheque = {
  id: "c1",
  status: "RECEIVED",
  deadline: new Date("2027-01-20"),
  planned: new Date("2027-01-15"),
};
const feed = (now, changes = {}) =>
  reminders({ ...cheque, ...changes }, now, [7, 3, 1]);

test("deposit and deadline use separate reminder dates", () => {
  assert.equal(feed("2027-01-08")[0].remaining, 7);
  assert.deepEqual(feed("2027-01-09"), []);
  assert.equal(feed("2027-01-14")[0].remaining, 1);
  assert.equal(feed("2027-01-15")[0].remaining, 0);
  assert.deepEqual(
    feed("2027-01-17").map((a) => [a.kind, a.remaining]),
    [
      ["soon", 3],
      ["delay", -2],
    ],
  );
  assert.deepEqual(feed("2027-01-15", { planned: null }), []);
});

test("overdue IDs stay dismissible across days and change after rescheduling", () => {
  const late = feed("2027-02-01");
  assert.deepEqual(
    late.map((a) => a.kind),
    ["late", "delay"],
  );
  assert.equal(late[1].id, feed("2027-01-16")[0].id);
  assert.notEqual(
    late[1].id,
    feed("2027-02-01", { planned: new Date("2027-01-25") })[1].id,
  );
  for (const status of ["DEPOSITED", "CANCELLED", "CLEARED", "BOUNCED"]) {
    assert.deepEqual(feed("2027-02-01", { status }), []);
    assert.ok(!reminderFilter("2027-02-01", [7]).status.in.includes(status));
  }
});
