import { cache } from "react";
import { redirect } from "next/navigation";
import { requirePageAccess, getEffectivePermissions } from "@/lib/permissions";
import { auth } from "@/lib/auth";
import { requireFeature } from "@/lib/features";
import type { PermissionKey } from "@/lib/permission-modules";
import type { Tab } from "./config";

export const storeAccess = cache(async () => {
  await requireFeature("ECOMMERCE");
  await requirePageAccess("ECOMMERCE_VIEW");
  const session = await auth();
  if (!session?.user) redirect("/login");
  const permissions = await getEffectivePermissions(session.user.id);
  return (p: PermissionKey) => permissions === "full" || permissions.has(p);
});

export function allowed(tab: Tab, can: (p: PermissionKey) => boolean) {
  if (!can("ECOMMERCE_VIEW")) return false;
  if (tab === "overview") return true;
  if (tab === "orders") return can("ORDERS_VIEW");
  if (!can("ECOMMERCE_MANAGE")) return false;
  if (tab === "couriers") return can("ORDERS_VIEW") && can("ORDERS_MANAGE");
  if (tab === "products" || tab === "discounts")
    return can("PRODUCTS_VIEW") && can("PRODUCTS_MANAGE");
  return true;
}
