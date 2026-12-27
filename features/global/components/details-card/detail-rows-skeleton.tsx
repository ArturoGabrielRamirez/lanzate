import { IndustrialTableShell } from "@/features/global/components/industrial-table"
import type { DetailRowsSkeletonProps } from "@/features/global/types/detail-skeleton.types"
import { Skeleton } from "@/features/shadcn/components/ui/skeleton"

/**
 * Loading twin of `DetailListSection` (variants, order items, batches, activity): the heading and
 * the industrial table frame with rows that have a thumbnail, two lines and a value.
 */
function DetailRowsSkeleton({ rows }: DetailRowsSkeletonProps) {
    return (
        <div aria-hidden="true" className="flex flex-col gap-2">
            <Skeleton className="mb-1 h-4 w-40" />
            <IndustrialTableShell>
                <div className="flex flex-col divide-y divide-border">
                    {Array.from({ length: rows }).map((_, index) => (
                        <div key={index} className="flex min-h-17 items-center gap-3 px-4 py-3">
                            <Skeleton className="size-10 shrink-0 rounded-md" />
                            <div className="flex min-w-0 flex-1 flex-col gap-2">
                                <Skeleton className="h-4 w-1/3" />
                                <Skeleton className="h-3 w-1/4" />
                            </div>
                            <Skeleton className="h-4 w-16 shrink-0" />
                        </div>
                    ))}
                </div>
            </IndustrialTableShell>
        </div>
    )
}

export { DetailRowsSkeleton }
