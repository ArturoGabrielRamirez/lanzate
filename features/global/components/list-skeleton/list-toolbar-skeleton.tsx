import type { ListToolbarSkeletonProps } from "@/features/global/types/list-toolbar-skeleton.types"
import { Skeleton } from "@/features/shadcn/components/ui/skeleton"

/**
 * The toolbar above a list (search box, filters and the primary action, all 36px tall) while the
 * data it needs, such as the plan limits, is still loading.
 */
function ListToolbarSkeleton({ primaryAction = true }: ListToolbarSkeletonProps) {
    return (
        <div aria-hidden="true" className="flex items-center gap-2">
            <Skeleton className="h-9 w-55 max-w-full rounded-md" />
            <Skeleton className="h-9 w-24 rounded-md" />
            {primaryAction && <Skeleton className="ml-auto h-9 w-40 rounded-md" />}
        </div>
    )
}

export { ListToolbarSkeleton }
