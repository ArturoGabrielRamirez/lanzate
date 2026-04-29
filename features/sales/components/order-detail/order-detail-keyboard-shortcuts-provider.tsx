'use client'

import { useHotkeys } from 'react-hotkeys-hook'

import { modalDepth } from '@/features/global/stores/modal-depth'
import { useKeyboardShortcutsStore } from '@/features/global/stores/keyboard-shortcuts-store'
import type { OrderDetailKeyboardShortcutsProviderProps } from '@/features/sales/types/order-detail.types'
import { useRouter } from '@/i18n/navigation'

export function OrderDetailKeyboardShortcutsProvider({
  ordersHref,
  orderReference,
  onOpenAddPayment,
  onOpenDispatch,
  onOpenRefund,
  onOpenPrint,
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

  // P — add payment (pago). Falls back to custom event so the page can stay a server component.
  useHotkeys('p', (e) => {
    if (disabled || modalDepth.get() > 0) return
    e.preventDefault()
    if (onOpenAddPayment) onOpenAddPayment()
    else document.dispatchEvent(new CustomEvent('order-detail:addPayment'))
  }, { enableOnFormTags: false })

  // E — dispatch fulfillment (enviar). Same event fallback pattern.
  useHotkeys('e', (e) => {
    if (disabled || modalDepth.get() > 0) return
    e.preventDefault()
    if (onOpenDispatch) onOpenDispatch()
    else document.dispatchEvent(new CustomEvent('order-detail:dispatch'))
  }, { enableOnFormTags: false })

  // R — refund (reembolso). Same event fallback pattern.
  useHotkeys('r', (e) => {
    if (disabled || modalDepth.get() > 0) return
    e.preventDefault()
    if (onOpenRefund) onOpenRefund()
    else document.dispatchEvent(new CustomEvent('order-detail:refund'))
  }, { enableOnFormTags: false })

  // Ctrl+P — print/download receipt (imprimir).
  // P is already taken by "pago" (add payment) in this context.
  // Ctrl+P overrides the browser native print dialog intentionally — we open
  // the /print route in a new tab instead of printing the current page.
  useHotkeys('ctrl+p', (e) => {
    if (disabled || modalDepth.get() > 0) return
    e.preventDefault()
    if (onOpenPrint) onOpenPrint()
    else document.dispatchEvent(new CustomEvent('order-detail:print'))
  }, { enableOnFormTags: false })

  return null
}
