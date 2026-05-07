import { useEffect, useRef, useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'

import { modalDepth } from '@/features/global/stores/modal-depth'
import type { UseListKeyboardNavOptions, UseListKeyboardNavResult } from '@/features/global/types/use-list-keyboard-nav.types'

export function useListKeyboardNav<T>({
  items,
  onSelect,
  disabled = false,
}: UseListKeyboardNavOptions<T>): UseListKeyboardNavResult {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const selectedRowRef = useRef<HTMLElement | null>(null)

  // Keep stable refs so hotkey handlers always see latest values
  const itemsRef = useRef(items)
  itemsRef.current = items
  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect

  // Reset selection whenever items reference changes
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setSelectedIndex(null) }, [items])

  // Scroll selected row into view after index change
  useEffect(() => {
    if (selectedIndex !== null) {
      selectedRowRef.current?.scrollIntoView({ block: 'nearest' })
    }
  }, [selectedIndex])

  useHotkeys(
    'arrowdown',
    (e) => {
      if (disabled || modalDepth.get() > 0) return
      e.preventDefault()
      const list = itemsRef.current
      if (list.length === 0) return
      setSelectedIndex((prev) => {
        const next = prev === null ? 0 : Math.min(prev + 1, list.length - 1)
        onSelectRef.current?.(list[next], next)
        return next
      })
    },
    { enableOnFormTags: true },
  )

  useHotkeys(
    'arrowup',
    (e) => {
      if (disabled || modalDepth.get() > 0) return
      e.preventDefault()
      const list = itemsRef.current
      if (list.length === 0) return
      setSelectedIndex((prev) => {
        const next = prev === null ? 0 : Math.max(prev - 1, 0)
        onSelectRef.current?.(list[next], next)
        return next
      })
    },
    { enableOnFormTags: true },
  )

  return { selectedIndex, setSelectedIndex, selectedRowRef }
}
