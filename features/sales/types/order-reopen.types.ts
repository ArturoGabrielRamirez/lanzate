/**
 * Order Reopen Types (M23)
 *
 * "Reactivar pedido": a cancelled order goes back to open — a Mercado Pago
 * payment or a transfer that arrived after it was cancelled.
 */

/**
 * Why a cancelled order can't be reopened:
 * - STOCK_DEDUCTED: its sale already took stock out (paid in the store before
 *   cancelling), reopening would have to take it again;
 * - HANDED_OVER: some goods were already picked up or delivered.
 */
export type OrderReopenBlocker = 'STOCK_DEDUCTED' | 'HANDED_OVER'

/** Whether the reopened order took its stock (paid) or holds it again (balance due). */
export interface ReopenCancelledOrderResult {
  paid: boolean
  /** Until when the stock is held again; null when it doesn't expire or was taken. */
  reservedUntil: Date | null
}

export interface ReopenOrderButtonProps {
  orderId: string
  blocker: OrderReopenBlocker | null
}
