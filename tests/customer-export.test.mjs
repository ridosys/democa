import { test } from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { tsImport } from "tsx/esm/api";

const { customerWorkbook } = await tsImport(
  "../src/features/customers/export.ts",
  import.meta.url,
);
const { readCustomers } = await tsImport(
  "../src/features/customers/import.ts",
  import.meta.url,
);

for (const lang of ["ar", "fr", "en"]) {
  test(`customer Excel export round trip in ${lang}`, async () => {
    const dictionary = (
      await tsImport(`../src/i18n/${lang}.ts`, import.meta.url)
    )[lang];
    const items = Array.from({ length: 15 }, (_, i) => ({
      name: "Client " + i,
      phone: "06123456" + String(i).padStart(2, "0"),
      email: null,
      address: "Rabat",
      notes: "=1+1",
      _count: { orders: 3 },
      totalPurchased: 100,
      totalPaid: 91.5,
      outstanding: 8.5,
      balance: -4.25,
    }));
    const buffer = await customerWorkbook(items, dictionary, lang === "ar");
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    const sheet = workbook.worksheets[0];
    assert.equal(sheet.rowCount, 16);
    assert.equal(sheet.getCell("B2").value, "0612345600");
    assert.equal(sheet.getCell("E2").value, "=1+1");
    assert.equal(sheet.getCell("I2").value, 8.5);
    assert.equal(sheet.getCell("J2").value, -4.25);
    const { rows, issues } = await readCustomers(buffer);
    assert.deepEqual(issues, []);
    assert.equal(rows.length, 15);
    assert.equal(rows[14].address, "Rabat");
    assert.equal(rows[14].notes, "=1+1");
    assert.equal(rows[14].phone, items[14].phone);
  });
}
