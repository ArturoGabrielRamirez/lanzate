import type { DetailRowsSkeletonProps } from "@/features/global/types/detail-skeleton.types"
import { Skeleton } from "@/features/shadcn/components/ui/skeleton"

/**
 * Loading twin of the lists under a detail page (variants, order items, activity): the heading
 * and rows with a thumbnail, two lines and a value.
 */
function DetailRowsSkeleton({ rows }: DetailRowsSkeletonProps) {
    return (
        <div aria-hidden="true" className="flex flex-col gap-2">
            <Skeleton className="mb-1 h-4 w-40" />
            {Array.from({ length: rows }).map((_, index) => (
                <div key={index} className="flex h-17.5 items-center gap-3 border border-border bg-card px-3">
                    <Skeleton className="size-10 shrink-0 rounded-md" />
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                        <Skeleton className="h-4 w-1/3" />
                        <Skeleton className="h-3 w-1/4" />
                    </div>
                    <Skeleton className="h-4 w-16 shrink-0" />
                </div>
            ))}
        </div>
    )
}

export { DetailRowsSkeleton }
