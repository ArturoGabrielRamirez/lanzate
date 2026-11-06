import { BaseCard, BaseCardContent, BaseCardHeader } from "@/features/global/components/base-card"
import type { DetailsCardSkeletonProps } from "@/features/global/types/detail-skeleton.types"
import { Skeleton } from "@/features/shadcn/components/ui/skeleton"

/**
 * Loading twin of DetailsCard: the same frame, with the header, the entity title with its meta,
 * the strip for the timeline and the sections of rows, so the page keeps its height when the data arrives.
 */
function DetailsCardSkeleton({ sections, subheader = true, className }: DetailsCardSkeletonProps) {
    return (
        <BaseCard rounded="md" size="sm" padding="none" grainy divided aria-hidden="true" className={className}>
            <BaseCardHeader
                className="gap-y-0"
                icon={<Skeleton className="size-4 rounded-xs" />}
                title={<Skeleton className="h-3 w-20" />}
                action={<Skeleton className="h-5 w-16 rounded-xs" />}
            />
            <BaseCardContent className="flex flex-col gap-0 p-0 pb-2">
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
                {subheader && (
                    <div className="px-2 pb-2">
                        <Skeleton className="h-12 w-full rounded-md" />
                    </div>
                )}
                <div className="flex flex-col">
                    {sections.map((rows, section) => (
                        <div key={section} className="flex flex-col">
                            {section > 0 && <div className="border-t border-dashed border-border/70" />}
                            <div className="px-3 pt-2.5 pb-2">
                                <Skeleton className="h-3.5 w-28" />
                            </div>
                            <div className="flex flex-col gap-px px-2 pb-1.5">
                                {Array.from({ length: rows }).map((_, row) => (
                                    <div key={row} className="flex h-8.5 items-center gap-2.5 px-1.5">
                                        <Skeleton className="size-6 shrink-0 rounded-md" />
                                        <Skeleton className="h-3.5 w-32 max-w-[40%]" />
                                        <Skeleton className="ml-auto h-3.5 w-24 max-w-[30%]" />
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            </BaseCardContent>
        </BaseCard>
    )
}

export { DetailsCardSkeleton }
