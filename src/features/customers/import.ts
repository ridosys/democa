import ExcelJS from "exceljs";
import { normalizeArabicName } from "@/lib/arabic-name";
import { customerSchema } from "./schema";

const headers = {
  name: [
    "Name",
    "Customer name",
    "Client name",
    "Nom",
    "Nom du client",
    "الاسم",
    "اسم العميل",
    "اسم الزبون",
  ],
  phone: [
    "Phone",
    "Phone number",
    "Phone / WhatsApp",
    "Mobile",
    "Téléphone",
    "Téléphone / WhatsApp",
    "Telephone",
    "Tél",
    "الهاتف",
    "رقم الهاتف",
    "الهاتف / واتساب",
  ],
  email: [
    "Email",
    "E-mail",
    "Courriel",
    "البريد الإلكتروني",
    "البريد الالكتروني",
  ],
  address: ["Address", "Adresse", "العنوان"],
  notes: ["Notes", "Note", "Remarques", "ملاحظات", "الملاحظات"],
};
type Field = keyof typeof headers;
const fields = Object.keys(headers) as Field[];
export type ImportIssue = {
  row: number;
  reason:
    | "name"
    | "phone"
    | "email"
    | "nameTakenError"
    | "phoneTakenError"
    | "validationError";
};
export type CustomerImportResult = { imported: number; issues: ImportIssue[] };

export async function customerTemplate() {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet("Customers");
  sheet.columns = fields.map((key) => ({
    header: headers[key][0],
    width: 28,
    style: { numFmt: "@" },
  }));
  sheet.getRow(1).font = { bold: true };
  return book.xlsx.writeBuffer();
}

export async function readCustomers(buffer: ArrayBuffer) {
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(buffer);
  const sheet = book.worksheets[0];
  if (!sheet || sheet.actualRowCount > 5001) throw new Error("Invalid sheet");
  const columns = new Map<Field, number>();
  sheet.getRow(1).eachCell((cell, index) => {
    const label = cell.text.trim().toLowerCase();
    const field = fields.find((key) =>
      headers[key].some((h) => h.toLowerCase() === label),
    );
    if (!field) return;
    if (columns.has(field)) throw new Error("Ambiguous headers");
    columns.set(field, index);
  });
  if (!columns.has("name")) throw new Error("Missing name");

  const issues: ImportIssue[] = [];
  const rows: {
    row: number;
    name: string;
    nameNormalized: string;
    phone: string;
    email: string | null;
    address: string | null;
    notes: string | null;
  }[] = [];
  sheet.eachRow((line, row) => {
    if (row === 1) return;
    const values = { name: "", phone: "", email: "", address: "", notes: "" };
    let invalid = false;
    for (const [key, index] of columns) {
      const cell = line.getCell(index);
      if (
        cell.type === ExcelJS.ValueType.Formula ||
        cell.type === ExcelJS.ValueType.Error
      )
        invalid = true;
      values[key] = cell.text.trim();
      if (
        key === "phone" &&
        typeof cell.value === "number" &&
        /^0{2,20}$/.test(cell.numFmt)
      ) {
        values.phone = values.phone.padStart(cell.numFmt.length, "0");
      }
    }
    if (!invalid && !Object.values(values).some(Boolean)) return;
    const parsed = customerSchema.safeParse({ ...values, isFavorite: false });
    const nameNormalized = normalizeArabicName(values.name);
    if (invalid || !parsed.success || !nameNormalized) {
      const field = parsed.success ? "name" : parsed.error.issues[0].path[0];
      issues.push({
        row,
        reason:
          !invalid &&
          (field === "name" || field === "phone" || field === "email")
            ? field
            : "validationError",
      });
      return;
    }
    const { name, phone, email, address, notes } = values;
    rows.push({
      row,
      name,
      nameNormalized,
      phone,
      email: email || null,
      address: address || null,
      notes: notes || null,
    });
  });
  if (!rows.length && !issues.length) throw new Error("Empty sheet");
  return { rows, issues };
}

export function selectNewCustomers(
  rows: Awaited<ReturnType<typeof readCustomers>>["rows"],
  existing: { nameNormalized: string; phone: string }[],
  adminId: string,
) {
  const names = new Set(existing.map((c) => c.nameNormalized));
  const phones = new Set(existing.map((c) => c.phone));
  const issues: ImportIssue[] = [];
  const data = rows.flatMap(({ row, ...customer }) => {
    const { nameNormalized, phone } = customer;
    if (names.has(nameNormalized) || (phone && phones.has(phone))) {
      issues.push({
        row,
        reason: names.has(nameNormalized)
          ? "nameTakenError"
          : "phoneTakenError",
      });
      return [];
    }
    names.add(nameNormalized);
    if (phone) phones.add(phone);
    return [{ ...customer, createdById: adminId }];
  });
  return { data, issues };
}
  