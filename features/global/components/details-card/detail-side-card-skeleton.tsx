import { IndustrialCard } from "@/features/global/components/industrial-card"
import type { DetailSideCardSkeletonProps } from "@/features/global/types/detail-skeleton.types"
import { Skeleton } from "@/features/shadcn/components/ui/skeleton"
import { cn } from "@/features/shadcn/utils/cn"

/**
 * Loading twin of the support cards beside a DetailsCard (images, summary, payments, actions):
 * the same frame with its header strip and a couple of lines, at the height the loaded card has.
 */
function DetailSideCardSkeleton({ className }: DetailSideCardSkeletonProps) {
    return (
        <IndustrialCard
            tone="raised"
            grainy
            aria-hidden="true"
            tag={<Skeleton className="h-3 w-24" />}
            className={cn("w-full", className)}
            contentClassName="gap-2 p-3"
        >
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
        </IndustrialCard>
    )
}

export { DetailSideCardSkeleton }
