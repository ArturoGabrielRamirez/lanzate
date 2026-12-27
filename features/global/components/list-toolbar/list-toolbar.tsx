import type { ListToolbarProps } from "@/features/global/types/list-toolbar.types"

/**
 * ListToolbar — the filter row above a list. Fixed order: search, filters, active-filters badge,
 * trailing, primary action. The left cluster takes the free width (the badge's own `md:ml-auto`
 * pushes it to the cluster's right end); the end group (trailing + primary action) is always at
 * the far right and the row does not wrap, like the pages' rows today.
 */
export function ListToolbar({ search, filters, activeFilters, trailing, primaryAction }: ListToolbarProps) {
    return (
        <div className="flex items-center gap-2">
            <div className="flex flex-1 items-center gap-2">
                {search}
                {filters}
                {activeFilters}
            </div>
            {(trailing || primaryAction) && (
                <div className="flex items-center gap-2">
                    {trailing}
                    {primaryAction}
                </div>
            )}
        </div>
    )
}
