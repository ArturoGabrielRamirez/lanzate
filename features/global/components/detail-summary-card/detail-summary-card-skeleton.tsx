import { IndustrialCard } from "@/features/global/components/industrial-card";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";

/** Loading twin of DetailSummaryCard: same frame, so the page keeps its height when the data arrives. */
export function DetailSummaryCardSkeleton() {
  return (
    <IndustrialCard
      tone="raised"
      grainy
      aria-hidden="true"
      tag={<Skeleton className="h-3 w-24" />}
      rev={<Skeleton className="h-3 w-16" />}
      contentClassName="gap-4 p-4 sm:p-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-2">
          <Skeleton className="h-8 w-56 max-w-full" />
          <Skeleton className="h-4 w-40 max-w-full" />
        </div>
        <div className="flex gap-2 sm:flex-col sm:items-end">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-5 w-28" />
        </div>
      </div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <Skeleton className="h-4 w-72 max-w-full" />
        <Skeleton className="h-10 w-32" />
      </div>
    </IndustrialCard>
  );
}
