import type { ListToolbarProps } from "@/features/global/types/list-toolbar.types"
import { cn } from "@/features/shadcn/utils/cn"

/**
 * ListToolbar — the filter row above a list. Fixed order: search, filters, active-filters badge,
 * trailing, primary action. Wraps on mobile. Without the badge (which pushes itself to the right
 * end), trailing and the primary action are pushed there instead.
 */
export function ListToolbar({ search, filters, activeFilters, trailing, primaryAction }: ListToolbarProps) {
    const hasEnd = Boolean(trailing) || Boolean(primaryAction)

    return (
        <div className="flex flex-wrap items-center gap-2">
            {search}
            {filters}
            {activeFilters}
            {hasEnd && (
                <div className={cn("flex items-center gap-2", !activeFilters && "ml-auto")}>
                    {trailing}
                    {primaryAction}
                </div>
            )}
        </div>
    )
}
