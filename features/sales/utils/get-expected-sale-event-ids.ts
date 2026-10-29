/**
 * Get Expected Sale Event Ids
 *
 * The campaigns the cashier or buyer saw on a line. Reads the list form
 * (expectedSaleEventIds) and falls back to the single-campaign form that
 * offline sales and carts from before combinable campaigns (D1) still send.
 * Returns undefined when the client sent neither — nothing to compare.
 */
export function getExpectedSaleEventIds(item: {
  expectedSaleEventIds?: string[] | null
  expectedSaleEventId?: string | null
}): string[] | undefined {
  if (item.expectedSaleEventIds) return item.expectedSaleEventIds
  if (item.expectedSaleEventId) return [item.expectedSaleEventId]
  return undefined
}
