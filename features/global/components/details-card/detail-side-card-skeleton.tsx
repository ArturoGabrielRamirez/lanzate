import { BaseCard, BaseCardContent, BaseCardHeader } from "@/features/global/components/base-card"
import type { DetailSideCardSkeletonProps } from "@/features/global/types/detail-skeleton.types"
import { Skeleton } from "@/features/shadcn/components/ui/skeleton"
import { cn } from "@/features/shadcn/utils/cn"

/**
 * Loading twin of the support cards beside a DetailsCard (images, summary, payments, actions):
 * the same frame with its header and a couple of lines, at the height the loaded card has.
 */
function DetailSideCardSkeleton({ className }: DetailSideCardSkeletonProps) {
    return (
        <BaseCard rounded="md" size="sm" padding="none" grainy divided aria-hidden="true" className={cn("w-full", className)}>
            <BaseCardHeader
                className="gap-y-0"
                icon={<Skeleton className="size-4 rounded-xs" />}
                title={<Skeleton className="h-3 w-24" />}
            />
            <BaseCardContent className="flex flex-1 flex-col gap-2 p-3">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-4 w-1/2" />
            </BaseCardContent>
        </BaseCard>
    )
}

export { DetailSideCardSkeleton }
