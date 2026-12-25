import { Skeleton } from "@/components/ui/skeleton";

export default function ProductsLoading() {
  return (
    <div className="product-loading catalog-loading" aria-busy="true">
      <Skeleton className="mb-5 h-3 w-28" />
      <div className="mb-4 flex items-center justify-between gap-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-10 w-64" />
      </div>
      <div className="grid items-start gap-6 min-[901px]:grid-cols-[clamp(224px,21vw,292px)_minmax(0,1fr)]">
        <div className="hidden space-y-6 rounded-xl border p-4 min-[901px]:block">
          <Skeleton className="h-6 w-24" />
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-11" />
          ))}
        </div>
        <div className="catalog-placeholders">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="flex items-center gap-3 rounded-xl border p-3 max-sm:flex-col-reverse">
              <div className="w-full min-w-0 space-y-3">
                <Skeleton className="h-3 w-1/2" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-3 w-2/3" />
                <Skeleton className="h-7" />
              </div>
              <Skeleton className="h-28 w-2/5 shrink-0 max-sm:w-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
