import { test } from "node:test";
import assert from "node:assert/strict";
import { chequeExtraction, parseScan } from "../src/features/cheques/ocr.ts";
import { suggestions, formValue } from "../src/features/cheques/ocr-form.ts";
import { chequePrompt } from "../src/features/cheques/ocr-prompt.ts";

const empty = JSON.parse(
  chequePrompt.slice(
    chequePrompt.indexOf("{"),
    chequePrompt.lastIndexOf("}") + 1,
  ),
);
function result(fields, warnings = []) {
  const confidence = { ...empty.confidence };
  for (const key of Object.keys(fields))
    confidence[key] = fields[key] === null ? 0 : 0.95;
  return { ...empty, ...fields, confidence, warnings };
}
function reject(data) {
  assert.equal(
    chequeExtraction.safeParse(data).success,
    false,
    JSON.stringify(data),
  );
}

test("redacted serial and missing holder stay blank, warnings survive", () => {
  const data = chequeExtraction.parse(
    result({ bankName: "CIH Bank" }, ["Serial redacted"]),
  );
  assert.deepEqual(Object.keys(suggestions(data)), ["bank"]);
  assert.deepEqual(data.warnings, ["Serial redacted"]);
  reject(result({ chequeNumber: "***123" }));
});

test("rejects amounts, phones and addresses mapped into identity fields", () => {
  for (const chequeNumber of [
    "50.000,00",
    "50 000,00 DH",
    "5250.50",
    "50MAD",
    "€500",
    "0612345678",
    123,
  ])
    reject(result({ chequeNumber }));
  reject(result({ chequeNumber: "050000", amount: "50000.00" }));
  for (const accountHolder of [
    "14 Rue Hassan II",
    "Agence Rabat",
    "+212 6 11 22 33 44",
    "Tel: 0522334455",
    "شارع محمد الخامس",
    "CIH Bank",
  ])
    reject(result({ accountHolder, bankName: "CIH Bank" }));
});

test("handwritten French and Arabic text stays verbatim with confidence and leading zeros", () => {
  const raw = result({
    chequeNumber: "00172",
    accountLastFour: "0009",
    accountHolder: "أحمد الإدريسي",
    bankBranch: "الرباط",
    beneficiary: "Société Amélie",
    issuePlace: "فاس",
    issueCountry: "MA",
    issueDate: "2019-08-31",
  });
  raw.confidence.accountHolder = 0.51;
  const hints = suggestions(chequeExtraction.parse(raw));
  assert.deepEqual(hints.holder, { value: "أحمد الإدريسي", confidence: 0.51 });
  assert.equal(hints.number.value, "00172");
  assert.equal(hints.accountLast4.value, "0009");
  assert.equal(hints.location.value, "فاس");
  assert.equal(hints.branch.value, "الرباط");
  assert.equal(hints.beneficiary.value, "Société Amélie");
  assert.equal(hints.issueDate.value, "2019-08-31");
});

test("French formats must be normalized by the model and only MAD fills the amount", () => {
  for (const [source, amount] of [
    ["50.000,00", "50000.00"],
    ["50 000,00 DH", "50000.00"],
    ["5.250,50", "5250.50"],
    ["Cinquante mille dirhams", "50000.00"],
  ]) {
    assert.ok(chequePrompt.includes('"' + source + '" means ' + amount));
    reject(result({ amount: source }));
    const data = chequeExtraction.parse(result({ amount, currency: "MAD" }));
    assert.equal(suggestions(data).amount.value, amount);
    for (const currency of [null, "EUR", "USD"])
      assert.equal(suggestions({ ...data, currency }).amount, undefined);
  }
  for (const amount of [0, "0.00", "1.2", "1.234", "-2.00", "100000000.00"])
    reject(result({ amount }));
});

test("ambiguous dates remain null, invalid dates and codes are rejected", () => {
  assert.equal(suggestions(chequeExtraction.parse(empty)).issueDate, undefined);
  for (const issueDate of [
    "03/04/05",
    "31-08-2019",
    "2025-02-29",
    "2025-13-02",
  ])
    reject(result({ issueDate }));
  for (const fields of [
    { currency: "ZZZ" },
    { issueCountry: "XX" },
    { accountLastFour: "12345" },
    { accountLastFour: 1234 },
  ])
    reject(result(fields));
});

test("conflicting amount keeps words and warning and never changes manual data", () => {
  const data = chequeExtraction.parse(
    result({ amountInWords: "Cinquante mille dirhams", currency: "MAD" }, [
      "Digits and words disagree",
    ]),
  );
  assert.equal(data.warnings.length, 1);
  assert.equal(suggestions(data).amount, undefined);
  const manual = {
    amount: "20.50",
    holder: "",
    number: "001",
    received: "2026-01-01",
  };
  const hints = suggestions(
    result({
      amount: "50000.00",
      currency: "MAD",
      accountHolder: "Ali",
      chequeNumber: "123",
      bankName: "BMCI",
    }),
  );
  for (const key of Object.keys(manual))
    assert.equal(formValue(manual, hints, key), manual[key]);
  assert.equal(suggestions(data, hints).bank.value, "BMCI");
  assert.deepEqual(suggestions(empty, hints).amount, {
    value: "50000.00",
    confidence: 0,
  });
});

test("strict contract rejects unexpected properties and invalid confidence", () => {
  for (const key of [
    "notes",
    "receivedDate",
    "invoiceAllocations",
    "status",
    "customerId",
    "payment",
  ])
    reject({ ...empty, [key]: null });
  for (const confidence of [
    {},
    { ...empty.confidence, notes: 0 },
    { ...empty.confidence, amount: 0.1 },
  ])
    reject({ ...empty, confidence });
  for (const score of [-1, 1.01, "0.5"]) {
    const data = result({ bankName: "BMCI" });
    data.confidence.bankName = score;
    reject(data);
  }
});

test("partial OCR rejects unsafe values while retaining valid readings", () => {
  const raw = result({
    bankName: "BMCI",
    accountHolder: "Rue Mohammed V",
    amount: "50.000,00",
    chequeNumber: 123,
  });
  raw.confidence.issueDate = 0.5;
  const scan = parseScan(JSON.stringify(raw));
  assert.deepEqual(scan.rejected.sort(), [
    "accountHolder",
    "amount",
    "chequeNumber",
    "issueDate",
  ]);
  assert.equal(scan.data.bankName, "BMCI");
  for (const key of scan.rejected) {
    assert.equal(scan.data[key], null);
    assert.equal(scan.data.confidence[key], 0);
  }
  chequeExtraction.parse(scan.data);
});

test("OCR handles fenced JSON but rejects malformed or unexpected structures", () => {
  assert.deepEqual(
    parseScan("```json\n" + JSON.stringify(empty) + "\n```").data,
    empty,
  );
  assert.equal(parseScan(" ").error, "empty");
  assert.equal(parseScan("{").error, "json");
  for (const raw of [
    null,
    {},
    { ...empty, status: "CLEARED" },
    { ...empty, confidence: { ...empty.confidence, notes: 1 } },
    { ...empty, warnings: 123 },
    { ...empty, bankName: undefined },
  ]) {
    assert.equal(parseScan(JSON.stringify(raw)).error, "schema");
  }
});

test("repeat scans clear rejected suggestions and foreign amounts while preserving edits", () => {
  const previous = suggestions(result({
    chequeNumber: "001234",
    bankName: "BMCI",
    amount: "200.00",
    currency: "MAD",
  }));
  const scan = parseScan(JSON.stringify(result({
    chequeNumber: "***123",
    currency: "EUR",
  })));
  const hints = suggestions({ ...scan.data, rejected: scan.rejected }, previous);
  assert.equal(hints.number, undefined);
  assert.equal(hints.amount, undefined);
  assert.deepEqual(hints.bank, { value: "BMCI", confidence: 0 });
  assert.equal(formValue({ number: "004321" }, hints, "number"), "004321");
});
