/**
 * Reason recorded on the movements written when a variant switches to
 * "Stock ilimitado" from the product edit form (updateFullProductData).
 */
export const UNLIMITED_STOCK_MOVEMENT_REASON = 'UNLIMITED_STOCK'

/**
 * Reason recorded on the movements written when a variant with sales is
 * archived ("Eliminar variante", or removed from the edit form): its stock
 * goes to 0 (archiveOrDeleteVariantData, sales-bajo-archived-variant-stock.md).
 */
export const VARIANT_ARCHIVED_MOVEMENT_REASON = 'VARIANT_ARCHIVED'
