export interface DetailsCardSkeletonProps {
    /** Rows of each section of the card, in order (e.g. [2, 3, 2] draws three sections). */
    sections: number[]
    /** Tiles of the row above the timeline (see DetailsCard `tiles`). Default 0. */
    tiles?: number
    /** Draw the strip under the entity title, where the activity timeline goes. Default true. */
    subheader?: boolean
    className?: string
}

export interface DetailSideCardSkeletonProps {
    /** Height of the whole card (e.g. "h-66"), taken from the card it stands for. */
    className: string
}

export interface DetailRowsSkeletonProps {
    /** Rows to draw under the heading. */
    rows: number
}
