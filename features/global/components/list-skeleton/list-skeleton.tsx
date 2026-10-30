import { IndustrialTableShell } from "@/features/global/components/industrial-table"
import type { ListSkeletonProps } from "@/features/global/types/list-skeleton.types"
import { Skeleton } from "@/features/shadcn/components/ui/skeleton"
import { cn } from "@/features/shadcn/utils/cn"

/**
 * Loading state of the paginated lists (orders, products, branches, activity): the same frame
 * as the loaded list, an industrial table with its column header and rows split by lines, and
 * the pagination underneath, so nothing jumps when the data arrives.
 */
function ListSkeleton({
    header,
    pagination,
    rows,
    gridClassName,
    columns,
    middleCells,
    middleKinds,
    rowClassName = "min-h-17",
    showAmount = false,
    actionButtons = 2,
    extraActionsClassName,
}: ListSkeletonProps) {
    return (
        <div className="flex min-h-[calc(100vh-280px)] w-full flex-col gap-6">
            <div className="flex flex-1 flex-col gap-1.5">
                <IndustrialTableShell>
                    {header}
                    <div className="flex flex-col divide-y divide-border">
                        {Array.from({ length: rows }).map((_, index) => (
                            <div key={index} className={cn("flex items-center md:grid", rowClassName, gridClassName)}>
                                <div className="flex min-w-0 items-center gap-3 px-4 py-3">
                                    <Skeleton className="size-10 shrink-0 rounded-md" />
                                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                                        <Skeleton className="h-4 w-3/5" />
                                        <Skeleton className="h-3 w-2/5" />
                                    </div>
                                    {showAmount && <Skeleton className="h-4 w-16 shrink-0" />}
                                </div>
                                {Array.from({ length: Math.max(columns - 2, 0) }).map((_, cell) => (
                                    <div key={cell} className={cn("hidden items-center justify-center self-stretch border-l border-border px-3", middleCells?.[cell] ?? "md:flex")}>
                                        {middleKinds?.[cell] === "text-button" ? (
                                            <div className="flex items-center gap-3">
                                                <div className="flex flex-col gap-1.5">
                                                    <Skeleton className="h-4 w-24" />
                                                    <Skeleton className="h-3 w-12" />
                                                </div>
                                                <Skeleton className="size-7 shrink-0 rounded-md" />
                                            </div>
                                        ) : (
                                            <Skeleton className="h-5 w-16 max-w-full rounded-xs" />
                                        )}
                                    </div>
                                ))}
                                <div className="hidden items-center justify-center gap-1.5 self-stretch border-l border-border px-3 md:flex">
                                    {Array.from({ length: actionButtons }).map((_, button) => (
                                        <Skeleton
                                            key={button}
                                            className={cn("size-7 rounded-md", button >= 2 && extraActionsClassName)}
                                        />
                                    ))}
                                </div>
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
