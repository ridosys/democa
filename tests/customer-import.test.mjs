import { test } from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { tsImport } from "tsx/esm/api";

const { customerTemplate, readCustomers, selectNewCustomers } = await tsImport(
  "../src/features/customers/import.ts",
  import.meta.url,
);

test("template preserves phone text and imports optional fields", async () => {
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(await customerTemplate());
  const sheet = book.worksheets[0];
  assert.equal(sheet.getColumn(2).numFmt, "@");
  sheet.addRow([" Ali ", "0612345678", "ali@example.org", "Rabat", "Note"]);
  sheet.addRow(["Amina"]);
  const { rows, issues } = await readCustomers(await book.xlsx.writeBuffer());
  assert.deepEqual(issues, []);
  assert.equal(rows[0].phone, "0612345678");
  assert.equal(rows[0].name, "Ali");
  assert.equal(rows[0].address, "Rabat");
  assert.equal(rows[0].notes, "Note");
  assert.equal(rows[1].phone, "");
  assert.equal(rows[1].email, null);
});

test("skip existing and repeated clients, report original row numbers", async () => {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet();
  sheet.addRows([
    ["Téléphone", "اسم العميل", "E-mail"],
    ["", "أحمد"],
    ["", "احمد"],
    ["0612345678", "Anas"],
    [612345679, "Sara"],
    ["0612345679", "Imane"],
    ["", "Omar", "bad"],
    ["123", "Amal"],
    ["", "Fatima"],
    ["", { formula: "1+2", result: 3 }],
  ]);
  sheet.getCell("A5").numFmt = "0000000000";
  const { rows, issues } = await readCustomers(await book.xlsx.writeBuffer());
  assert.deepEqual(
    issues.map((i) => i.row),
    [7, 8, 10],
  );
  const result = selectNewCustomers(
    rows,
    [{ nameNormalized: "fatima", phone: "0612345678" }],
    "staff",
  );
  assert.deepEqual(
    result.issues.map((i) => i.row),
    [3, 4, 6, 9],
  );
  assert.deepEqual(
    result.data.map((c) => c.name),
    ["أحمد", "Sara"],
  );
  assert.equal(result.data[1].phone, "0612345679");
  assert.equal(result.data[1].createdById, "staff");
});

test("reject missing or ambiguous name headers, empty or malformed files", async () => {
  for (const header of [["Phone"], ["Name", "Nom"]]) {
    const book = new ExcelJS.Workbook();
    book.addWorksheet().addRows([header, ["John"]]);
    await assert.rejects(readCustomers(await book.xlsx.writeBuffer()));
  }
  await assert.rejects(readCustomers(await customerTemplate()));
  await assert.rejects(readCustomers(Buffer.from("bad file")));
});
