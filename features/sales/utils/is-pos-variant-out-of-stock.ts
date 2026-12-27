import type { PosVariantResult } from '@/features/sales/types/pos.types'

/**
 * Whether the POS refuses to add a variant for lack of stock: it tracks stock and none is sellable. Stock that comes
 * from the catalog saved on the device (`isStockFromSaved`, no connection) is old and never refuses: the sale goes to
 * the queue and the server re-checks it when it uploads (it accepts and warns).
 */
export function isPosVariantOutOfStock(variant: Pick<PosVariantResult, 'trackInventory' | 'totalStock' | 'isStockFromSaved'>): boolean {
  return !variant.isStockFromSaved && variant.trackInventory && variant.totalStock <= 0
}
