/**
 * Units already given back per order line.
 *
 * A refund records the lines it returned in OrderRefundItem; refunds made
 * before that table existed only left RETURN_RESTOCK movements (when the units
 * went back to stock). Taking the larger of the two per line covers both, so a
 * line returned the old way can't be returned again (audit A1).
 */
export function computeReturnedQuantities(
  refundItems: { orderItemId: string; quantity: number }[],
  returnRestockMovements: { orderItemId: string | null; quantityDelta: number }[],
): Map<string, number> {
  const refunded = new Map<string, number>()
  for (const item of refundItems) {
    refunded.set(item.orderItemId, (refunded.get(item.orderItemId) ?? 0) + item.quantity)
  }

  const restocked = new Map<string, number>()
  for (const movement of returnRestockMovements) {
    if (!movement.orderItemId) continue
    restocked.set(movement.orderItemId, (restocked.get(movement.orderItemId) ?? 0) + movement.quantityDelta)
  }

  const returned = new Map<string, number>()
  for (const id of new Set([...refunded.keys(), ...restocked.keys()])) {
    returned.set(id, Math.max(refunded.get(id) ?? 0, restocked.get(id) ?? 0))
  }
  return returned
}
