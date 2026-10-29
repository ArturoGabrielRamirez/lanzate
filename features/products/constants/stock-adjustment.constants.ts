/**
 * "Ajustar stock" — manual per-branch stock adjustment
 * (sales-full-audit-2026-10-28.md, C5).
 */

/** Why the stock changed — stored on each MANUAL_ADJUSTMENT movement's metadata. */
export const STOCK_ADJUSTMENT_REASONS = ['STOCK_RECEIVED', 'COUNT_CORRECTION', 'DAMAGE_OR_LOSS', 'OTHER'] as const

export const STOCK_ADJUSTMENT_DEFAULT_REASON = 'STOCK_RECEIVED'

/** i18n key (under products.inventory.adjust.reasons) per reason. */
export const STOCK_ADJUSTMENT_REASON_LABEL_KEYS = {
  STOCK_RECEIVED: 'stockReceived',
  COUNT_CORRECTION: 'countCorrection',
  DAMAGE_OR_LOSS: 'damageOrLoss',
  OTHER: 'other',
} as const

/** Upper bound for a branch's stock — VariantInventory.quantity is a Postgres int. */
export const STOCK_ADJUSTMENT_MAX_QUANTITY = 1_000_000

export const STOCK_ADJUSTMENT_NOTE_MAX_LENGTH = 500

/**
 * Prisma's interactive-transaction default (5 s) is shorter than the 10 s
 * lock_timeout: a wait on a row a sale is holding would surface as a generic
 * "transaction expired" instead of the lock error (audit A3).
 */
export const STOCK_ADJUSTMENT_TRANSACTION_OPTIONS = { timeout: 15000, maxWait: 5000 }

/** Note on the movement when Navi (the AI assistant) changes stock. */
export const NAVI_STOCK_ADJUSTMENT_NOTE = 'Navi'

/**
 * Reason recorded on the movements written when a variant switches to
 * "Stock ilimitado" from the product edit form (updateFullProductData).
 */
export const UNLIMITED_STOCK_MOVEMENT_REASON = 'UNLIMITED_STOCK'

/** Branch | Actual | Apartado | Nuevo stock — shared by the dialog's header and rows. */
export const ADJUST_STOCK_ROW_GRID_CLASSNAME = 'md:grid-cols-[2fr_80px_90px_160px]'
