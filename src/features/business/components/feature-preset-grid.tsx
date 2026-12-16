"use client";

import { typePresentation, featureIcons } from "./business-icons";
import { useTransition } from "@/hooks/use-activity";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { updateFeatureDefault } from "@/features/business/actions";
import { FEATURE_KEYS, type FeatureKey } from "@/lib/feature-catalog";
import { useLocale } from "@/i18n/locale-provider";
import type { BusinessTypeRow } from "@/features/business/queries";

/**
 * Every business type's stored preset, editable directly — the
 * admin-facing replacement for what used to be a hardcoded
 * BUSINESS_TYPE_PRESETS map in code. Rows are the fixed FEATURE_KEYS
 * catalog (each one wired to real gating elsewhere in the app); columns
 * are whatever business types currently exist, including ones the admin
 * added themselves.
 */
export function FeaturePresetGrid({
  businessTypes,
  presetsByBusinessType,
}: {
  businessTypes: BusinessTypeRow[];
  presetsByBusinessType: Record<string, Record<FeatureKey, boolean>>;
}) {
  const [isPending, startTransition] = useTransition();
  const { t } = useLocale();

  function handleToggle(
    businessTypeId: string,
    key: FeatureKey,
    enabled: boolean,
  ) {
    startTransition(async () => {
      const result = await updateFeatureDefault({
        businessTypeId,
        key,
        enabled,
      });
      if (result.error) toast.error(result.error);
    });
  }

  const labels = t.settings.business;
  const columns = businessTypes.map((type) => ({
    id: type.id,
    ...typePresentation(type, presetsByBusinessType[type.id], labels),
  }));
  return (
    <div className="overflow-x-auto rounded-lg border" aria-busy={isPending}>
      <table
        className="w-full border-separate border-spacing-0 text-sm"
        aria-label={labels.presetsTitle}
      >
        <thead className="bg-muted dark:bg-muted">
          <tr>
            <th
              scope="col"
              className="sticky start-0 z-1 w-[42%] bg-muted px-3 py-2 text-start dark:bg-muted"
            >
              {labels.featureColumn}
            </th>
            {columns.map(({ id, title, Icon }) => (
              <th
                scope="col"
                key={id}
                className="min-w-26 px-2 py-2 @lg:min-w-32"
              >
                <span className="inline-flex items-center justify-center gap-2 align-middle">
                  <Icon className="hidden size-4 shrink-0 @lg:block" />
                  <bdi className="max-w-48 [overflow-wrap:anywhere]">
                    {title}
                  </bdi>
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {FEATURE_KEYS.map((key) => {
            const Icon = featureIcons[key];
            const label = labels.features[key].label;
            return (
              <tr
                key={key}
                className="group transition-colors hover:bg-muted/45 focus-within:bg-muted/45"
              >
                <th
                  scope="row"
                  className="sticky start-0 z-1 border-t bg-card px-2 py-2 text-start text-xs font-semibold @lg:px-3 @lg:py-1.5 @lg:text-sm"
                >
                  <span className="flex min-w-24 items-center gap-3 [overflow-wrap:anywhere]">
                    <Icon
                      className="hidden size-5 shrink-0 @sm:block"
                      strokeWidth={1.7}
                    />
                    {label}
                  </span>
                </th>
                {columns.map(({ id, title }) => (
                  <td key={id} className="border-t px-2 text-center">
                    <Switch
                      aria-label={title + " — " + label}
                      className="cursor-pointer align-middle data-checked:bg-primary data-unchecked:bg-slate-300 dark:data-unchecked:bg-slate-600 [&_[data-slot=switch-thumb]]:bg-white"
                      checked={presetsByBusinessType[id]?.[key] ?? false}
                      disabled={isPending}
                      onCheckedChange={(checked) =>
                        handleToggle(id, key, checked)
                      }
                    />
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
