"use client";

import { useState } from "react";
import { useTransition } from "@/hooks/use-activity";
import { toast } from "sonner";
import { RotateCcw } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  updateFeatureOverride,
  resetFeatureOverrides,
} from "@/features/business/actions";
import { useLocale } from "@/i18n/locale-provider";
import type { FeatureRow } from "@/features/business/queries";

export function ResetOverrides({ features }: { features: FeatureRow[] }) {
  const [isPending, startTransition] = useTransition();
  const [resetOpen, setResetOpen] = useState(false);
  const { t } = useLocale();

  const hasOverrides = features.some((feature) => feature.isOverridden);

  function handleReset() {
    startTransition(async () => {
      const result = await resetFeatureOverrides();
      if (result?.error) {
        toast.error(result.error);
        return;
      }
      setResetOpen(false);
      toast.success(t.settings.business.toastReset);
    });
  }

  return (
    <AlertDialog open={resetOpen} onOpenChange={setResetOpen}>
      <AlertDialogTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="sm"
            title={t.settings.business.resetConfirmDescription}
            className="h-8 cursor-pointer border bg-muted/30 text-xs shadow-sm"
            disabled={isPending || !hasOverrides}
          >
            <RotateCcw className="size-4" />
            {t.settings.business.resetButton}
          </Button>
        }
      />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t.settings.business.resetButton}</AlertDialogTitle>
          <AlertDialogDescription>
            {t.settings.business.resetConfirmDescription}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t.common.cancel}</AlertDialogCancel>
          <AlertDialogAction disabled={isPending} onClick={handleReset}>
            {t.settings.business.resetButton}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function FeatureToggleList({ features }: { features: FeatureRow[] }) {
  const [isPending, startTransition] = useTransition();
  const { t } = useLocale();

  function handleToggle(key: FeatureRow["key"], enabled: boolean) {
    startTransition(async () => {
      const result = await updateFeatureOverride({ key, enabled });
      if (result?.error) {
        toast.error(result.error);
        return;
      }
      toast.success(t.settings.business.toastFeatureUpdated);
    });
  }

  return (
    <div className="grid gap-3 @3xl:grid-cols-2" aria-busy={isPending}>
      {features.map((feature) => {
        const labels = t.settings.business.features[feature.key];
        return (
          <div
            key={feature.key}
            className="flex items-start justify-between gap-4 rounded-xl border p-4 transition-colors has-[[aria-checked=true]]:border-primary/30 has-[[aria-checked=true]]:bg-primary/5"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Label>{labels.label}</Label>
                {feature.isOverridden && (
                  <Badge variant="outline" className="text-xs">
                    {t.settings.business.overriddenBadge}
                  </Badge>
                )}
              </div>
              <p className="text-xs leading-5 text-muted-foreground">
                {labels.description}
              </p>
            </div>
            <Switch
              aria-label={labels.label}
              checked={feature.enabled}
              disabled={isPending}
              onCheckedChange={(checked) => handleToggle(feature.key, checked)}
            />
          </div>
        );
      })}
    </div>
  );
}
