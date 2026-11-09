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

/**
 * Reason recorded on the movements written when "Eliminar producto" archives a
 * product with sales: every variant's stock goes to 0
 * (archiveOrDeleteProductData, sales-bajo-archived-variant-stock.md, decision 4).
 * Archiving from the status selector or the bulk "Archivar" keeps the stock.
 */
export const PRODUCT_DELETED_MOVEMENT_REASON = 'PRODUCT_DELETED'

/**
 * What an archived variant's SKU becomes: `<sku>~del~<variant id>`, which frees
 * the original (unique across the whole database) for a new variant. The
 * original stays in `deletedSku` (archiveVariantsData, variantDisplaySku).
 */
export const ARCHIVED_SKU_SEPARATOR = '~del~'
