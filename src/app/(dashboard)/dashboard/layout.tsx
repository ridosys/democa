import { OrderNotifications } from "@/features/store/order-notifications";
import { canReceiveOrders } from "@/features/store/order-alerts";
import { cookies } from "next/headers";
import { WorkspaceTools } from "@/components/layout/workspace-tools";
import { redirect } from "next/navigation";
import {
  SidebarProvider,
  SidebarInset,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { UnsavedChangesProvider } from "@/components/shared/unsaved-changes";
import { auth } from "@/lib/auth";
import { getSidebarCounts } from "@/features/dashboard/queries";
import { getSystemSettings } from "@/features/settings/queries";
import { getEffectivePermissions } from "@/lib/permissions";
import { getEffectiveFeatures } from "@/lib/features";
import { isBusinessSettingsManagementEnabled } from "@/lib/env-features";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, stats, settings, features] = await Promise.all([
    auth(),
    getSidebarCounts(),
    getSystemSettings(),
    getEffectiveFeatures(),
  ]);

  // Defense in depth: proxy.ts already guards /dashboard/**, but this
  // layout re-checks auth close to the render so any route added under
  // (admin) is protected even if the proxy matcher is ever misconfigured.
  if (!session?.user) {
    redirect("/login");
  }

  const effectivePermissions = await getEffectivePermissions(session.user.id);
  const permissions =
    effectivePermissions === "full"
      ? ("full" as const)
      : Array.from(effectivePermissions);

  return (
    <OrderNotifications
      key={session.user.id}
      adminId={
        canReceiveOrders(features.ECOMMERCE, effectivePermissions)
          ? session.user.id
          : null
      }
    >
      <SidebarProvider
        className="dashboard-shell"
        defaultOpen={(await cookies()).get("sidebar_state")?.value !== "false"}
      >
        <AppSidebar
          adminName={session?.user?.name ?? ""}
          appName={settings.appName}
          logoUrl={settings.logoUrl}
          permissions={permissions}
          features={features}
          businessSettingsManagementEnabled={isBusinessSettingsManagementEnabled()}
          pendingOrders={stats.pendingOrders}
          lowStock={stats.lowStockCount}
          unpaidInvoices={stats.unpaidInvoicesCount}
        />
        <SidebarInset>
          <header className="sticky top-0 z-10 flex h-[55px] shrink-0 items-center gap-2 border-b bg-header px-2 sm:px-4 print:hidden">
            <SidebarTrigger />
            <Separator orientation="vertical" className="h-4" />
            <WorkspaceTools
              key={session.user.id}
              adminId={session.user.id}
              canViewCheques={features.CHEQUES && (permissions === "full" || permissions.includes("CHEQUES_VIEW"))}
              navigation={[
                permissions,
                features,
                isBusinessSettingsManagementEnabled(),
              ]}
              counts={{
                pendingOrders: stats.pendingOrders,
                lowStock: stats.lowStockCount,
                unpaidInvoices: stats.unpaidInvoicesCount,
              }}
              name={session.user.name ?? ""}
            />
          </header>
          <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 print:p-0">
            <div className="workspace mx-auto w-full min-w-0 max-w-[1400px]">
              <UnsavedChangesProvider>{children}</UnsavedChangesProvider>
            </div>
          </div>
        </SidebarInset>
      </SidebarProvider>
    </OrderNotifications>
  );
}
