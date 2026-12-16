import { Skeleton } from "@/components/ui/skeleton";
export default function Loading() {
  return (
    <div aria-busy="true" className="space-y-4">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-12" />
      <div className="grid gap-3 lg:grid-cols-[35%_1fr]">
        <Skeleton className="h-96" />
        <Skeleton className="h-96" />
      </div>
    </div>
  );
}
