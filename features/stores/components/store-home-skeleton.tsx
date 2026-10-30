import { Skeleton } from "@/features/shadcn/components/ui/skeleton"
import { STORE_HOME_SKELETON_CHECKLISTS, STORE_HOME_SKELETON_TILES } from "@/features/stores/constants"

/**
 * Loading twin of "Mi tienda": the grid of quick-access tiles beside the setup checklist cards,
 * with the same two-column split as the loaded page (stacked, checklist first, on phones).
 */
export function StoreHomeSkeleton() {
    return (
        <div aria-hidden="true" className="flex flex-col-reverse gap-4 md:flex-row">
            <section className="min-w-0 flex-1 space-y-4">
                <div className="grid w-full grid-cols-2 gap-3 lg:grid-cols-1 xl:grid-cols-2">
                    {Array.from({ length: STORE_HOME_SKELETON_TILES }).map((_, index) => (
                        <div key={index} className="flex h-14 items-center gap-3 border border-border bg-card px-3">
                            <Skeleton className="size-9 shrink-0 rounded-md" />
                            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                                <Skeleton className="h-4 w-24" />
                                <Skeleton className="h-3 w-36 max-w-full" />
                            </div>
                            <Skeleton className="size-3 shrink-0" />
                        </div>
                    ))}
                </div>
            </section>
            <section className="flex w-full flex-col gap-3 md:w-130 md:shrink-0">
                {Array.from({ length: STORE_HOME_SKELETON_CHECKLISTS }).map((_, index) => (
                    <div key={index} className="flex flex-col gap-3 border border-border bg-card p-3">
                        <Skeleton className="h-4 w-2/3" />
                        <Skeleton className="h-3 w-full" />
                        <div className="flex items-center gap-3 border border-border p-2">
                            <Skeleton className="size-10 shrink-0 rounded-md" />
                            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                                <Skeleton className="h-3.5 w-32" />
                                <Skeleton className="h-3 w-full" />
                            </div>
                            <Skeleton className="h-8 w-28 shrink-0 rounded-md" />
                        </div>
                        <div className="flex justify-end gap-2">
                            <Skeleton className="h-8 w-32 rounded-md" />
                            <Skeleton className="h-8 w-28 rounded-md" />
                        </div>
                    </div>
                ))}
            </section>
        </div>
    )
}
