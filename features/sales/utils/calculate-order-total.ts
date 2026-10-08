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
 * When an item has an `eventPrice` that is lower than the DB price, the event
 * price is used as the effective unit price (Best Deal Wins). This reduces the
 * subtotal by the discount amount which is later recorded as lineDiscount.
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

    // Apply event price when it is lower than DB price (Best Deal Wins, server-side guard)
    const effectivePrice =
      item.eventPrice !== undefined && item.eventPrice < dbPrice.toNumber()
        ? new Decimal(item.eventPrice)
        : dbPrice

    return sum.add(effectivePrice.mul(item.quantity))
  }, new Decimal(0))
}
