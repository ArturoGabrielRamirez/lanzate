import type { ReactNode } from "react"

export interface ListSkeletonProps {
    /** The list's own column header, so the skeleton lines up with the real columns. */
    header: ReactNode
    /** The list's pagination in its loading state. */
    pagination: ReactNode
    /** Placeholder rows to draw. */
    rows: number
    /** The same grid class the list's header and rows use (e.g. ORDER_ROW_GRID_CLASSNAME), so the columns line up. */
    gridClassName: string
    /** Number of columns of that grid: the first holds the name, the last the actions, the rest a short value. */
    columns: number
    /** Display class of each middle column, for lists that hide some at narrow widths (default "md:flex"). */
    middleCells?: string[]
}
