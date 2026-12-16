import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { canAccessDashboard, hasPermission } from "@/lib/permissions";
import { hasFeature } from "@/lib/features";
import { getSystemSettings } from "@/features/settings/queries";
import { getDictionary } from "@/i18n/server";
import { LocaleSwitcher } from "@/components/shared/locale-switcher";
import { BrandMark } from "@/components/shared/brand-mark";
import { LandingChooser } from "@/features/auth/components/landing-chooser";

export const dynamic = "force-dynamic";

export default async function ChoosePage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const [t, settings, canDashboard, hasPosPermission, retailCaisseEnabled, cafeCaisseEnabled] =
    await Promise.all([
      getDictionary(),
      getSystemSettings(),
      canAccessDashboard(),
      hasPermission("POS_VIEW"),
      hasFeature("RETAIL_CAISSE"),
      hasFeature("CAFE_CAISSE"),
    ]);
  // Whichever Caisse is actually reachable for this installation — a POS
  // role with neither toggle on has nowhere La Caisse card can send them.
  const canPos = hasPosPermission && (retailCaisseEnabled || cafeCaisseEnabled);
  const caisseHref = cafeCaisseEnabled ? "/caisse/cafe" : "/caisse";

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-muted/30 p-4 py-10">
      <div className="absolute top-4 end-4">
        <LocaleSwitcher />
      </div>

      <div className="w-full max-w-xl space-y-6">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="rounded-2xl border bg-card p-3 shadow-panel">
            <BrandMark size="xl" logoUrl={settings.logoUrl} />
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight">
              {t.auth.chooser.title}
            </h1>
            <p className="text-sm text-muted-foreground">
              {t.auth.chooser.subtitle}
            </p>
          </div>
        </div>

        <LandingChooser canDashboard={canDashboard} canPos={canPos} caisseHref={caisseHref} />

        <p className="text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} {settings.appName}
        </p>
      </div>
    </main>
  );
}
