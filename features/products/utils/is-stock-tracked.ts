interface StockTrackingFlags {
  /** `trackInventory` of the product. */
  productTrackInventory: boolean;
  /** `trackInventory` of the variant. */
  variantTrackInventory: boolean;
}

/**
 * Whether the stock of a variant is counted. It is when the product AND the variant track
 * inventory. If either does not, the variant is unlimited: it has no quantity to show, never
 * runs out and is not deducted when sold.
 *
 * One rule for the whole app (the lists, the detail, the point of sale and the sale itself).
 * Before, each screen worked it out its own way, and a product made with unlimited stock showed
 * "Ilimitado" in one place and "Sin stock" in the others.
 */
export function isStockTracked({ productTrackInventory, variantTrackInventory }: StockTrackingFlags): boolean {
  return productTrackInventory && variantTrackInventory;
}
