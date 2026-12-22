import { cache } from "react";
import { hasFeature } from "@/lib/features";
import { getEffectivePermissions } from "@/lib/permissions";
import { auth } from "@/lib/auth";
export const access = cache(async function access() {
  const id = (await auth())?.user?.id;
  if (!id || !(await hasFeature("CHEQUES"))) return null;
  const p = await getEffectivePermissions(id);
  if (p === "full") return { id, manage: true, reverse: true, export: true };
  if (!p.has("CHEQUES_VIEW")) return null;
  return {
    id,
    manage: p.has("CHEQUES_MANAGE"),
    reverse: p.has("SETTINGS_MANAGE"),
    export: p.has("REPORTS_VIEW"),
  };
});
