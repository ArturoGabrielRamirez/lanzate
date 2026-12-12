import { IndustrialCard } from "@/features/global/components/industrial-card"
import { Skeleton } from "@/features/shadcn/components/ui/skeleton"
import { STORE_CARD_SKELETON_ACTIONS, STORE_CARDS_SKELETON_COUNT } from "@/features/stores/constants"
import type { StoreCardsSkeletonProps } from "@/features/stores/types/store-cards-skeleton.types"

/** Loading twin of a store card: the data-plate strip, the logo with name and description, and the action icons. */
function StoreCardSkeleton() {
    return (
        <IndustrialCard tone="raised"
            tag={<Skeleton className="h-2.5 w-20 rounded-xs" />}
            rev={<Skeleton className="h-2.5 w-14 rounded-xs" />}
            grainy
            className="w-full"
        >
            <div className="flex flex-1 flex-col gap-4 p-4">
                <div className="flex flex-col items-center gap-3 text-center lg:flex-row lg:items-start lg:text-left">
                    <Skeleton className="size-20 shrink-0 rounded-md" />
                    <div className="flex w-full min-w-0 flex-col items-center gap-2 pt-1 lg:items-start">
                        <Skeleton className="h-5 w-3/5" />
                        <Skeleton className="h-3 w-4/5" />
                    </div>
                </div>
                <div className="mt-auto flex justify-end gap-1.5">
                    {Array.from({ length: STORE_CARD_SKELETON_ACTIONS }).map((_, index) => (
                        <Skeleton key={index} className="size-7 rounded-md" />
                    ))}
                </div>
            </div>
        </IndustrialCard>
    )
}

/** Loading twin of the "new store" card: tag, icon, title, subtitle and the create button. */
function NewStoreCardSkeleton() {
    return (
        <IndustrialCard tone="raised" tag={<Skeleton className="h-2.5 w-24 rounded-xs" />} grainy className="min-h-30">
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-4">
                <Skeleton className="size-16 rounded-md" />
                <div className="flex flex-col items-center gap-2">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-3 w-40" />
                </div>
                <Skeleton className="h-8 w-28 rounded-md" />
            </div>
        </IndustrialCard>
    )
}

/** Loading twin of the dashboard hero (DashboardFirstStepHero): tag, icon, title, subtitle, three step cards and the button. */
function FirstStoreCardSkeleton() {
    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <IndustrialCard tone="raised" tag={<Skeleton className="h-2.5 w-24 rounded-xs" />} grainy className="min-h-60 flex-1">
                <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6 overflow-y-auto p-4 md:gap-8 md:p-8">
                    <Skeleton className="size-18 rounded-full" />
                    <div className="flex flex-col items-center gap-2">
                        <Skeleton className="h-7 w-56" />
                        <Skeleton className="h-4 w-64" />
                    </div>
                    <div className="grid w-full max-w-4xl grid-cols-1 gap-3 md:grid-cols-3 md:gap-4">
                        {Array.from({ length: 3 }).map((_, index) => (
                            <IndustrialCard key={index} tag={<Skeleton className="h-2.5 w-16 rounded-xs" />} className="h-full">
                                <div className="flex flex-1 items-center gap-4 p-6 md:flex-col md:text-center">
                                    <Skeleton className="size-14 shrink-0 rounded-none" />
                                    <div className="flex w-full flex-col items-center gap-2">
                                        <Skeleton className="h-4 w-32" />
                                        <Skeleton className="h-3 w-full" />
                                    </div>
                                </div>
                            </IndustrialCard>
                        ))}
                    </div>
                    <Skeleton className="h-10 w-40 rounded-md" />
                </div>
            </IndustrialCard>
        </div>
    )
}

/** Loading twin of the Navi card, which only exists on large screens, pinned to the third column. */
function NaviCardSkeleton() {
    return (
        <IndustrialCard tone="raised"
            tag={<Skeleton className="h-2.5 w-12 rounded-xs" />}
            grainy
            className="hidden lg:col-start-3 lg:flex lg:[grid-row:1]"
        >
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-4">
                <Skeleton className="size-14 rounded-md" />
                <div className="flex flex-col items-center gap-2">
                    <Skeleton className="h-4 w-16" />
                    <Skeleton className="h-3 w-36" />
                </div>
            </div>
        </IndustrialCard>
    )
}

/**
 * The grid of store cards while it loads, with the same columns and row height as StoresGrid:
 * store cards, the "new store" card and, on the dashboard, the Navi card.
 */
function StoreCardsSkeleton({ storeCards = STORE_CARDS_SKELETON_COUNT, showNaviCard = false, firstStore = false }: StoreCardsSkeletonProps) {
    // The hero takes the whole height of the dashboard, so it is not a cell of the grid
    if (firstStore) return <FirstStoreCardSkeleton />

    return (
        <div className="grid grid-cols-2 gap-4 lg:auto-rows-[minmax(250px,auto)] lg:grid-cols-3">
            {Array.from({ length: storeCards }).map((_, index) => (
                <StoreCardSkeleton key={index} />
            ))}
            <NewStoreCardSkeleton />
            {showNaviCard && <NaviCardSkeleton />}
        </div>
    )
}

export { StoreCardsSkeleton }
