import type { ReactNode } from "react"

export interface ListPageLayoutProps {
    /** One `ListBanner`, or several in a fragment */
    banner?: ReactNode
    /** A `ListToolbar` */
    toolbar?: ReactNode
    /** The list (or its empty state), takes the leftover height */
    children: ReactNode
    /** A `ListFooter`, always at the bottom of the page */
    footer?: ReactNode
}
