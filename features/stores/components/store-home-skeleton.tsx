import { Skeleton } from "@/features/shadcn/components/ui/skeleton"
import {
    STORE_HOME_SKELETON_CHECKLIST_STEPS,
    STORE_HOME_SKELETON_TILES,
    STORE_HOME_SKELETON_WARNINGS,
} from "@/features/stores/constants"

/**
 * Loading twin of "Mi tienda": the grid of quick-access tiles beside the setup checklist cards,
 * with the same two-column split as the loaded page (stacked, checklist first, on phones).
 */
export function StoreHomeSkeleton() {
    return (
        <div aria-hidden="true" className="@container w-full">
          <div className="flex flex-col-reverse gap-4 @6xl:flex-row">
            <section className="@container min-w-0 flex-1 space-y-4">
                <div className="grid w-full grid-cols-1 gap-3 @xl:grid-cols-2">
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
            <section className="flex flex-col gap-3 @6xl:w-130 @6xl:shrink-0">
                {STORE_HOME_SKELETON_CHECKLIST_STEPS.map((steps, card) => (
                    <div key={card} className="flex flex-col border border-border bg-card">
                        <div className="flex h-18.5 flex-col justify-center gap-2 px-3">
                            <Skeleton className="h-4 w-2/3" />
                            <Skeleton className="h-3 w-full" />
                        </div>
                        <div className="flex flex-col gap-2 border-t border-border p-3">
                            {Array.from({ length: steps }).map((_, step) => (
                                <div key={step} className="flex h-16 items-center gap-3 border border-border p-2">
                                    <Skeleton className="size-10 shrink-0 rounded-md" />
                                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                                        <Skeleton className="h-3.5 w-32" />
                                        <Skeleton className="h-3 w-full" />
                                    </div>
                                    <Skeleton className="h-8 w-28 shrink-0 rounded-md" />
                                </div>
                            ))}
                        </div>
                        <div className="flex justify-end gap-2 border-t border-border p-3">
                            <Skeleton className="h-8 w-32 rounded-md" />
                            <Skeleton className="h-8 w-28 rounded-md" />
                        </div>
                    </div>
                ))}
                {Array.from({ length: STORE_HOME_SKELETON_WARNINGS }).map((_, warning) => (
                    <div key={warning} className="flex min-h-18 items-center gap-3 border border-border bg-card p-3">
                        <Skeleton className="size-12 shrink-0 rounded-md" />
                        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                            <Skeleton className="h-3.5 w-3/5" />
                            <Skeleton className="h-3 w-full" />
                        </div>
                        <Skeleton className="h-8 w-28 shrink-0 rounded-md" />
                    </div>
                ))}
            </section>
          </div>
        </div>
    )
}
