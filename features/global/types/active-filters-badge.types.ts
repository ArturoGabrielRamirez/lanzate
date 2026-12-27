export interface ActiveFiltersBadgeProps {
  /** Filters different from their default (search, status, sort...). */
  count: number
  /** Resets every filter to its default. */
  onClear: () => void
  /** While the filtered results load: spinner instead of the filter icon. */
  isPending?: boolean
}
