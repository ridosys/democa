import { Skeleton } from "@/components/ui/skeleton";
import { FEATURE_KEYS } from "@/lib/feature-catalog";

export default function BusinessSettingsLoading() {
  return (
    <div aria-busy="true" className="@container -m-4 space-y-5 bg-[#eef3fb] p-4 sm:p-6 dark:bg-muted/30">
      <div className="flex items-center justify-between gap-4">
        <div className="flex-1 space-y-2">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-4 w-3/4" />
        </div>
        <Skeleton className="h-9 w-32" />
      </div>
      <Skeleton className="h-6 w-32" />
      <div className="grid gap-4 @2xl:grid-cols-2">
        <Skeleton className="h-21 bg-card" />
        <Skeleton className="h-21 bg-card" />
      </div>
      <div className="space-y-3 rounded-xl bg-card p-4">
        <Skeleton className="h-6 w-1/3" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-9 w-full" />
        {FEATURE_KEYS.map((key) => (
          <Skeleton key={key} className="h-6 w-full" />
        ))}
      </div>
    </div>
  );
}
