import type { ReactNode } from "react"

export interface DetailListSectionProps {
  /** Icon of the heading (a 16 px icon; the section tints it). */
  icon: ReactNode
  title: ReactNode
  /** Number shown in the outline badge next to the title (e.g. how many rows there are in all). */
  count?: ReactNode
  /** Right side of the heading, e.g. the "add" button. */
  action?: ReactNode
  /** Column header of the table (an `IndustrialTableHeader`). Omitted when the list is empty. */
  header?: ReactNode
  /** Draws `emptyState` instead of the table. */
  isEmpty?: boolean
  /** Usually `<EmptyState size="compact" ... />`. */
  emptyState?: ReactNode
  /** The rows (`IndustrialTableRow`), already split by lines. */
  children?: ReactNode
  className?: string
}
