'use client'

import { useHotkeys } from 'react-hotkeys-hook'

import { useKeyboardShortcutsStore } from '@/features/global/stores/keyboard-shortcuts-store'
import type { OrderDetailKeyboardShortcutsProviderProps } from '@/features/sales/types/order-detail.types'
import { useRouter } from '@/i18n/navigation'

export function OrderDetailKeyboardShortcutsProvider({
  ordersHref,
  orderReference,
}: OrderDetailKeyboardShortcutsProviderProps) {
  const router = useRouter()
  const { hintMode } = useKeyboardShortcutsStore()
  const disabled = hintMode === 'disabled'

  // Esc — back to orders list
  useHotkeys('escape', (e) => {
    if (disabled) return
    e.preventDefault()
    router.push(ordersHref)
  }, { enableOnFormTags: false })

  // C — copy order reference to clipboard
  useHotkeys('c', (e) => {
    if (disabled) return
    e.preventDefault()
    navigator.clipboard.writeText(orderReference).catch(() => undefined)
  }, { enableOnFormTags: false })

  return null
}
