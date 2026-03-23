/**
 * Returns a typed inventory status label based on stock count.
 * Used by variant list rows and variant detail views.
 */
export function getInventoryStatus(stock: number): 'OUT_OF_STOCK' | 'LOW_STOCK' | 'IN_STOCK' {
  if (stock === 0) return 'OUT_OF_STOCK';
  if (stock < 10) return 'LOW_STOCK';
  return 'IN_STOCK';
}
