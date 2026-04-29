export interface UseListKeyboardNavOptions<T> {
  items: T[]
  onSelect?: (item: T, index: number) => void
  disabled?: boolean
}

export interface UseListKeyboardNavResult {
  selectedIndex: number | null
  setSelectedIndex: (index: number | null) => void
  selectedRowRef: React.RefObject<HTMLElement | null>
}
