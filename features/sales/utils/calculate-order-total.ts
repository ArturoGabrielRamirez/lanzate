import { Prisma } from '@prisma/client';

import type { PosOrderItemInput } from '@/features/sales/types';

const { Decimal } = Prisma;
type DecimalType = Prisma.Decimal;

/**
 * Calculate Order Total
 *
 * Pure utility function that calculates order total from items and price map.
 * Used in data layer within transaction context.
 *
 * @param items - Order items with quantities
 * @param pricesMap - Map of variantId → price (from DB)
 * @returns Total order amount as Decimal
 * @throws Error if price not found for any variant
 */
export function calculateOrderTotal(
  items: PosOrderItemInput[],
  pricesMap: Map<string, DecimalType>
): DecimalType {
  return items.reduce((sum, item) => {
    if (!item.variantId) {
      // Custom/service item (precio libre) — uses cashier-set customUnitPrice
      const unitPrice = new Decimal(item.customUnitPrice ?? 0)
      return sum.add(unitPrice.mul(item.quantity))
    }

    const dbPrice = pricesMap.get(item.variantId)
    if (!dbPrice) {
      throw new Error(`Price not found for variant ${item.variantId}`)
    }

    return sum.add(dbPrice.mul(item.quantity))
  }, new Decimal(0))
}
