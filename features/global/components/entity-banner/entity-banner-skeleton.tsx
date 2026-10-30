import type { EntityBannerSkeletonProps } from "@/features/global/types/entity-banner-skeleton.types"
import { Skeleton } from "@/features/shadcn/components/ui/skeleton"

/**
 * Loading twin of EntityBanner (store and profile headers): the same 113px band, inside the same
 * `container` frame with side borders, with the square logo or avatar, the name with its role
 * badge, the description and the action buttons.
 */
function EntityBannerSkeleton({ actions }: EntityBannerSkeletonProps) {
    return (
        <div aria-hidden="true" className="w-full border-b border-border">
            <div className="container mx-auto flex min-h-28 items-center gap-4 border-x border-border px-4 py-4">
                <Skeleton className="size-20 shrink-0 rounded-md" />
                <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                    <div className="flex items-center gap-3">
                        <Skeleton className="h-7 w-56 max-w-[60%]" />
                        <Skeleton className="h-5 w-24 rounded-xs" />
                    </div>
                    <Skeleton className="h-4 w-80 max-w-full" />
                </div>
                <div className="hidden items-center gap-2 self-end md:flex">
                    {Array.from({ length: actions }).map((_, index) => (
                        <Skeleton key={index} className="size-8 rounded-md" />
                    ))}
                </div>
            </div>
        </div>
    )
}

export { EntityBannerSkeleton }
