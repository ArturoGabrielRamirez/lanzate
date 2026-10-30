import { IndustrialTableShell } from "@/features/global/components/industrial-table"
import type { ListSkeletonProps } from "@/features/global/types/list-skeleton.types"
import { Skeleton } from "@/features/shadcn/components/ui/skeleton"

/**
 * Loading state of the paginated lists (orders, products, branches, activity): the same frame
 * as the loaded list, an industrial table with its column header and rows split by lines, and
 * the pagination underneath, so nothing jumps when the data arrives.
 */
function ListSkeleton({ header, pagination, rows }: ListSkeletonProps) {
    return (
        <div className="flex min-h-[calc(100vh-280px)] w-full flex-col gap-6">
            <div className="flex flex-1 flex-col gap-1.5">
                <IndustrialTableShell>
                    {header}
                    <div className="flex flex-col divide-y divide-border">
                        {Array.from({ length: rows }).map((_, index) => (
                            <div key={index} className="flex min-h-17 items-center gap-4 px-4 py-3">
                                <Skeleton className="size-10 shrink-0 rounded-md" />
                                <div className="flex min-w-0 flex-1 flex-col gap-2">
                                    <Skeleton className="h-4 w-1/3" />
                                    <Skeleton className="h-3 w-1/4" />
                                </div>
                                <Skeleton className="hidden h-6 w-24 shrink-0 md:block" />
                            </div>
                        ))}
                    </div>
                </IndustrialTableShell>
            </div>
            <div className="mt-auto border-t border-border/40 pt-4">{pagination}</div>
        </div>
    )
}

export { ListSkeleton }
