import type { ReactNode } from "react"

export interface ListSkeletonProps {
    /** The list's own column header, so the skeleton lines up with the real columns. */
    header: ReactNode
    /** The list's pagination in its loading state. */
    pagination: ReactNode
    /** Placeholder rows to draw. */
    rows: number
}
