import type { ReactNode } from "react"

export interface ListToolbarProps {
    /** `SearchField` (already sized by the caller) */
    search?: ReactNode
    /** `FiltersDialog` */
    filters?: ReactNode
    /** `ActiveFiltersBadge` (it places itself at the right end) */
    activeFilters?: ReactNode
    /** Segmented control or extra buttons */
    trailing?: ReactNode
    /** The page's main button, last in the row */
    primaryAction?: ReactNode
}
