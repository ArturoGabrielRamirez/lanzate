export interface ListToolbarSkeletonProps {
    /** Draw the search box at the left. Default true. */
    search?: boolean
    /** Draw the primary action at the right ("Add product", "New branch"). Default true. */
    primaryAction?: boolean
    /** Other 36px buttons at the right end of the row (e.g. "Actualizar", "Exportar"). Default 0. */
    trailingActions?: number
}
