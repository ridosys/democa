import { customerWorkbook } from "@/features/customers/export";
import {
  customerFilters,
  getCustomersPage,
} from "@/features/customers/queries";
import { getDictionary, getLocale } from "@/i18n/server";
import { requireFeatureForAction } from "@/lib/features";
import { requirePermission } from "@/lib/permissions";

export async function GET(request: Request) {
  const access = await requirePermission("CUSTOMERS_MANAGE");
  if (!access.ok)
    return Response.json({ error: access.error }, { status: access.status });
  const feature = await requireFeatureForAction("CUSTOMERS");
  if (!feature.ok)
    return Response.json({ error: feature.error }, { status: 403 });
  const filters = customerFilters(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  const [{ items }, t, locale] = await Promise.all([
    getCustomersPage({ ...filters, page: null }),
    getDictionary(),
    getLocale(),
  ]);
  const file = await customerWorkbook(items, t, locale === "ar");
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="customers-export.xlsx"',
      "Cache-Control": "private, no-store",
    },
  });
}
