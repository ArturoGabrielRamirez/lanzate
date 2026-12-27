import { FIELD_RADIUS_CLASSNAME } from "@/features/global/constants/form-field.constants"
import type { ListToolbarSkeletonProps } from "@/features/global/types/list-toolbar-skeleton.types"
import { Skeleton } from "@/features/shadcn/components/ui/skeleton"
import { cn } from "@/features/shadcn/utils/cn"

/**
 * The filter row above a list (search box, the Filters button, and the actions at the right end,
 * all 36px tall with the fields' radius) while the data it needs is still loading. The Filters
 * button is icon-only on mobile, like FiltersDialog.
 */
function ListToolbarSkeleton({ search = true, primaryAction = true, trailingActions = 0 }: ListToolbarSkeletonProps) {
    return (
        <div aria-hidden="true" className="flex items-center gap-2">
            {search && <Skeleton className={cn("h-9 w-55 max-w-full", FIELD_RADIUS_CLASSNAME)} />}
            <Skeleton className={cn("h-9 w-9 md:w-24", FIELD_RADIUS_CLASSNAME)} />
            {Array.from({ length: trailingActions }).map((_, index) => (
                <Skeleton
                    key={index}
                    className={cn("h-9 w-28", index === 0 && !primaryAction && "ml-auto", FIELD_RADIUS_CLASSNAME)}
                />
            ))}
            {primaryAction && <Skeleton className={cn("h-9 w-9 md:w-40", trailingActions === 0 && "ml-auto", FIELD_RADIUS_CLASSNAME)} />}
        </div>
    )
}

export { ListToolbarSkeleton }
