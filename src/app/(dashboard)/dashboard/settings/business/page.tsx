import { Card } from "@/components/ui/card";
import { getBusinessSettingsView } from "@/features/business/queries";
import { BusinessTypeForm } from "@/features/business/components/business-type-form";
import { FeaturePresetGrid } from "@/features/business/components/feature-preset-grid";
import {
  ResetOverrides,
  FeatureToggleList,
} from "@/features/business/components/feature-toggle-list";
import { requirePageAccess } from "@/lib/permissions";
import { requireBusinessSettingsManagementEnabled } from "@/lib/env-features";
import { getDictionary } from "@/i18n/server";

export const dynamic = "force-dynamic";

export default async function BusinessSettingsPage() {
  await requirePageAccess("SETTINGS_MANAGE");
  requireBusinessSettingsManagementEnabled();

  const [
    t,
    { businessTypes, activeBusinessTypeId, features, presetsByBusinessType },
  ] = await Promise.all([getDictionary(), getBusinessSettingsView()]);

  return (
    <div className="@container space-y-5">
      <BusinessTypeForm
        businessTypes={businessTypes}
        activeBusinessTypeId={activeBusinessTypeId}
        presetsByBusinessType={presetsByBusinessType}
      />
      <Card className="gap-5 p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-[1_1_22rem] space-y-1">
            <h2 className="text-base font-bold">
              {t.settings.business.presetsTitle}
            </h2>
            <p className="text-xs leading-5 text-muted-foreground">
              {t.settings.business.presetsDescription}
            </p>
          </div>
          <ResetOverrides features={features} />
        </div>
        <FeaturePresetGrid
          businessTypes={businessTypes}
          presetsByBusinessType={presetsByBusinessType}
        />
      </Card>
      <Card className="gap-3 p-4 shadow-sm">
        <div className="space-y-1">
          <h2 className="text-base font-bold">
            {t.settings.business.featuresTitle}
          </h2>
          <p className="text-xs leading-5 text-muted-foreground">
            {t.settings.business.featuresDescription}
          </p>
        </div>
        <FeatureToggleList features={features} />
      </Card>
    </div>
  );
}
