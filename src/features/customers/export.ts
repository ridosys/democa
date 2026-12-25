import ExcelJS from "exceljs";
import type { Dictionary } from "@/i18n/dictionaries";
import type { getCustomersPage } from "./queries";

type Customer = Awaited<ReturnType<typeof getCustomersPage>>["items"][number];

export async function customerWorkbook(
  items: Customer[],
  t: Dictionary,
  rtl: boolean,
) {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet(t.admin.customers, {
    views: [{ state: "frozen", ySplit: 1, rightToLeft: rtl }],
  });
  const c = t.customers;
  sheet.columns = [
    { header: c.columnName, width: 30 },
    { header: c.columnPhone, width: 24, style: { numFmt: "@" } },
    { header: c.columnEmail, width: 34 },
    { header: c.addressLabel, width: 40 },
    { header: t.orders.notesLabel, width: 40 },
    { header: c.columnOrdersCount, width: 22 },
    ...[c.totalPurchased, c.totalPaid, c.outstandingAmount, c.balance].map(
      (label) => ({
        header: label + " (DH)",
        width: Math.max(24, label.length + 10),
        style: { numFmt: "#,##0.00" },
      }),
    ),
  ];
  const header = sheet.getRow(1);
  header.height = 26;
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF204EC3" },
  };
  header.alignment = { vertical: "middle" };
  sheet.autoFilter = "A1:J1";
  for (const customer of items) {
    sheet.addRow([
      customer.name,
      customer.phone,
      customer.email,
      customer.address,
      customer.notes,
      customer._count.orders,
      customer.totalPurchased,
      customer.totalPaid,
      customer.outstanding,
      customer.balance,
    ]);
  }
  return book.xlsx.writeBuffer();
}
