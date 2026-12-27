export interface StoreCardsSkeletonProps {
    /** Store cards to draw before the "new store" card. */
    storeCards?: number
    /** The user has no stores yet: draw the single "first store" card instead of the grid. */
    firstStore?: boolean
    /** Draw the Navi card pinned to the third column (the dashboard shows it, the stores list does not). */
    showNaviCard?: boolean
}
