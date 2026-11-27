import { IndustrialCard } from "@/features/global/components/industrial-card"
import { FIELD_RADIUS_CLASSNAME } from "@/features/global/constants/form-field.constants"
import type { DetailsCardSkeletonProps } from "@/features/global/types/detail-skeleton.types"
import { Skeleton } from "@/features/shadcn/components/ui/skeleton"
import { cn } from "@/features/shadcn/utils/cn"

/**
 * Loading twin of DetailsCard: the same frame, with the header, the entity title with its meta,
 * the strip for the timeline and the sections of rows, so the page keeps its height when the data arrives.
 */
function DetailsCardSkeleton({ sections, tiles = 0, subheader = true, className }: DetailsCardSkeletonProps) {
    return (
        <IndustrialCard
            tone="raised"
            grainy
            aria-hidden="true"
            tag={<Skeleton className="h-3 w-20" />}
            rev={<Skeleton className="h-5 w-16 rounded-xs" />}
            className={className}
            contentClassName="gap-0 pb-2"
        >
            <div className="flex items-start justify-between gap-2 px-3 pt-2.5 pb-3">
                <div className="flex min-w-0 flex-col gap-2">
                    <Skeleton className="h-7 w-56 max-w-full" />
                    <Skeleton className="h-5 w-72 max-w-full" />
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <Skeleton className="h-3 w-12" />
                    <Skeleton className="h-4 w-16" />
                </div>
            </div>
            {tiles > 0 && (
                <div className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2 px-3 pb-3">
                    {Array.from({ length: tiles }).map((_, index) => (
                        <Skeleton key={index} className={cn("h-18", FIELD_RADIUS_CLASSNAME)} />
                    ))}
                </div>
            )}
            {subheader && (
                <div className="px-2 pb-2">
                    <Skeleton className={cn("h-12 w-full", FIELD_RADIUS_CLASSNAME)} />
                </div>
            )}
            <div className="flex flex-col">
                {sections.map((rows, section) => (
                    <div key={section} className="flex flex-col">
                        {section > 0 && (
                                <div className="px-3">
                                    <div className="border-t border-dashed border-border/70" />
                                </div>
                            )}
                        <div className="px-3 pt-2.5 pb-2">
                            <Skeleton className="h-3.5 w-28" />
                        </div>
                        <div className="flex flex-col gap-px px-2 pb-1.5">
                            {Array.from({ length: rows }).map((_, row) => (
                                <div key={row} className="flex h-8.5 items-center gap-2.5 px-1.5">
                                    <Skeleton className={cn("size-6 shrink-0", FIELD_RADIUS_CLASSNAME)} />
                                    <Skeleton className="h-3.5 w-32 max-w-[40%]" />
                                    <Skeleton className="ml-auto h-3.5 w-24 max-w-[30%]" />
                                </div>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </IndustrialCard>
    )
}

export { DetailsCardSkeleton }
