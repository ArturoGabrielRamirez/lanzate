'use client'

import { useHotkeys } from 'react-hotkeys-hook'

import { modalDepth } from '@/features/global/stores/modal-depth'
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

  // Esc — back to orders list
  useHotkeys('escape', (e) => {
    e.preventDefault()
    router.push(ordersHref)
  }, { enableOnFormTags: false })

  // C — copy order reference to clipboard
  useHotkeys('c', (e) => {
    e.preventDefault()
    navigator.clipboard.writeText(orderReference).catch(() => undefined)
  }, { enableOnFormTags: false })

  // P — add payment (pago). Falls back to custom event so the page can stay a server component.
  useHotkeys('p', (e) => {
    if (modalDepth.get() > 0) return
    e.preventDefault()
    if (onOpenAddPayment) onOpenAddPayment()
    else document.dispatchEvent(new CustomEvent('order-detail:addPayment'))
  }, { enableOnFormTags: false })

  // E — dispatch fulfillment (enviar). Same event fallback pattern.
  useHotkeys('e', (e) => {
    if (modalDepth.get() > 0) return
    e.preventDefault()
    if (onOpenDispatch) onOpenDispatch()
    else document.dispatchEvent(new CustomEvent('order-detail:dispatch'))
  }, { enableOnFormTags: false })

  // R — refund (reembolso). Same event fallback pattern.
  useHotkeys('r', (e) => {
    if (modalDepth.get() > 0) return
    e.preventDefault()
    if (onOpenRefund) onOpenRefund()
    else document.dispatchEvent(new CustomEvent('order-detail:refund'))
  }, { enableOnFormTags: false })

  // I — print/download receipt (Imprimir).
  // P is already taken by "pago". I is suppressed globally on order detail routes.
  useHotkeys('i', (e) => {
    if (modalDepth.get() > 0) return
    e.preventDefault()
    if (onOpenPrint) onOpenPrint()
    else document.dispatchEvent(new CustomEvent('order-detail:print'))
  }, { enableOnFormTags: false })

  return null
}
