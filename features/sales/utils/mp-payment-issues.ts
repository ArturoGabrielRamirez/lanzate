import type { MpPaymentIssue } from '@/features/sales/types/webhook.types'

/**
 * The MercadoPago payment issues noted on an order (NOTE_ADDED events with
 * metadata.paymentIssues, written by applyMpPaymentToOrderService, block 1):
 * paid twice, a different amount, or another currency.
 */
export function getMpPaymentIssues(events: Array<{ type: string; metadata: unknown }>): MpPaymentIssue[] {
  return events.flatMap((event) => {
    if (event.type !== 'NOTE_ADDED' || !event.metadata || typeof event.metadata !== 'object') return []
    const issues = (event.metadata as { paymentIssues?: unknown }).paymentIssues
    return Array.isArray(issues) ? (issues as MpPaymentIssue[]) : []
  })
}
