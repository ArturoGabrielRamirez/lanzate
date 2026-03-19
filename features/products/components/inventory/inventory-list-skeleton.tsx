import { Skeleton } from "@/features/shadcn/components/ui/skeleton";

/**
 * InventoryListSkeleton Component
 *
 * Loading placeholder for the inventory list.
 * Shows skeleton cards matching the layout of InventoryTransferRow.
 */
export function InventoryListSkeleton() {
  return (
    <div className="flex w-full flex-col gap-6">
      {/* Header skeleton */}
      <div className="flex items-center justify-between gap-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-10 w-32" />
      </div>

      {/* Column header (desktop) */}
      <div className="hidden md:flex h-12 items-center gap-4 rounded-lg bg-muted/40 px-4">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-4 w-24" />
      </div>

      {/* Row skeletons */}
      <div className="flex flex-col gap-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="rounded-lg border bg-card p-4"
          >
            <div className="flex items-center gap-4">
              <Skeleton className="size-12 rounded" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-3 w-32" />
              </div>
              <Skeleton className="h-9 w-24" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
