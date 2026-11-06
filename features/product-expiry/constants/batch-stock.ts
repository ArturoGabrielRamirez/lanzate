/**
 * Why a lot change moved stock (sales-full-audit-2026-10-28.md, A10) — stored
 * as `metadata.reason` on the MANUAL_ADJUSTMENT movement it writes, next to the
 * lot id, so every change of a lot shows up in the stock history.
 */
export const BATCH_STOCK_MOVEMENT_REASONS = {
  BATCH_CREATED: 'BATCH_CREATED',
  BATCH_TOTAL_LOSS: 'BATCH_TOTAL_LOSS',
  BATCH_RENEWED: 'BATCH_RENEWED',
  BATCH_ENTRY_ERROR: 'BATCH_ENTRY_ERROR',
  BATCH_QUANTITY_CORRECTION: 'BATCH_QUANTITY_CORRECTION',
  BATCH_PARTIAL_CREDIT: 'BATCH_PARTIAL_CREDIT',
  /** "Igualar el stock a los lotes" (bloque 2): stock set to SUM(lots), not tied to one lot. */
  STOCK_LOTS_RECONCILED: 'STOCK_LOTS_RECONCILED',
} as const

export type BatchStockMovementReason = (typeof BATCH_STOCK_MOVEMENT_REASONS)[keyof typeof BATCH_STOCK_MOVEMENT_REASONS]
