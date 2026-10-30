import { getTranslations } from "next-intl/server"

import { Skeleton } from "@/features/shadcn/components/ui/skeleton"

const PLACEHOLDER_ROWS = 6

/**
 * Generic page skeleton for `loading.tsx`: a title, a toolbar and a list. It only has to
 * hold the place while a route segment streams in; screens with their own Suspense
 * fallbacks replace it with something closer to their real layout.
 */
async function PageLoading() {
    const t = await getTranslations("global.pageLoading")

    return (
        <div className="flex w-full flex-1 flex-col gap-4 p-4" role="status" aria-busy="true" aria-label={t("label")}>
            <Skeleton className="h-8 w-48" />
            <div className="flex gap-2">
                <Skeleton className="h-10 max-w-sm flex-1" />
                <Skeleton className="h-10 w-24" />
            </div>
            <div className="flex flex-col gap-2">
                {Array.from({ length: PLACEHOLDER_ROWS }).map((_, index) => (
                    <Skeleton key={index} className="h-16 w-full" />
                ))}
            </div>
        </div>
    )
}

export { PageLoading }
