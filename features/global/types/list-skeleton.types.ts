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
    /** Min height of a row, to match the loaded list (default "min-h-17", 68px). */
    rowClassName?: string
    /** Draw a short amount at the end of the first column, as orders and products do. */
    showAmount?: boolean
    /** Action buttons in the last column (default 2). */
    actionButtons?: number
    /** Display class of the buttons after the second, for lists that show fewer actions at narrow widths (default always shown). */
    extraActionsClassName?: string
    /** What each middle column shows: a short "chip" (default) or "text-button", two lines of text plus a button (the SKU column). */
    middleKinds?: ("chip" | "text-button")[]
    /** Display class of each middle column, for lists that hide some at narrow widths (default "md:flex"). */
    middleCells?: string[]
}
