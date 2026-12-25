import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/permissions";
import { requireFeatureForAction } from "@/lib/features";
import { prisma } from "@/lib/prisma";
import { getDictionary } from "@/i18n/server";
import {
  customerTemplate,
  readCustomers,
  selectNewCustomers,
} from "@/features/customers/import";

async function authorize() {
  const access = await requirePermission("CUSTOMERS_MANAGE");
  if (!access.ok)
    return Response.json({ error: access.error }, { status: access.status });
  const feature = await requireFeatureForAction("CUSTOMERS");
  if (!feature.ok)
    return Response.json({ error: feature.error }, { status: 403 });
  return access;
}

export async function GET() {
  const access = await authorize();
  if (access instanceof Response) return access;
  return new Response(new Uint8Array(await customerTemplate()), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="customers.xlsx"',
    },
  });
}

export async function POST(request: Request) {
  const access = await authorize();
  if (access instanceof Response) return access;
  const t = await getDictionary();
  const invalid = () =>
    Response.json({ error: t.customers.excel.invalid }, { status: 400 });
  let parsed;
  try {
    const file = (await request.formData()).get("file");
    if (
      !(file instanceof File) ||
      !/\.xlsx$/i.test(file.name) ||
      file.size > 5 * 1024 * 1024
    )
      return invalid();
    parsed = await readCustomers(await file.arrayBuffer());
  } catch {
    return invalid();
  }
  const { rows, issues } = parsed;
  const result = await prisma.$transaction(
    async (tx) => {
      const existing = await tx.customer.findMany({
        where: {
          OR: [
            { nameNormalized: { in: rows.map((r) => r.nameNormalized) } },
            { phone: { in: rows.map((r) => r.phone).filter(Boolean) } },
          ],
        },
        select: { nameNormalized: true, phone: true },
      });
      const selected = selectNewCustomers(rows, existing, access.adminId);
      if (selected.data.length)
        await tx.customer.createMany({ data: selected.data });
      return {
        imported: selected.data.length,
        issues: [...issues, ...selected.issues].sort((a, b) => a.row - b.row),
      };
    },
    { isolationLevel: "Serializable" },
  );
  if (result.imported) revalidatePath("/dashboard/customers");
  return Response.json(result);
}
