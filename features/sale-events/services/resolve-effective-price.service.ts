/**
 * Resolve Effective Price Service
 *
 * Finds all currently-running SaleEvents for a given variant and returns
 * the lowest effective price (Best Deal Wins).
 *
 * Returns null when:
 * - No active events apply to the variant
 * - Product.allowPromotions = false
 * - Only COMBO_PRICE events exist and no cartProductIds are provided
 */

import { prisma } from '@/features/core';
import { SaleEventDiscountType, SaleEventScope, SaleEventStatus } from '@/features/sale-events/types';
import type { EffectivePriceResult, RunningEventForPricing } from '@/features/sale-events/types';

/**
 * Resolve the effective price for a variant based on active sale events.
 *
 * @param variantId - The product variant ID to resolve pricing for
 * @param storeId - The store ID (used to scope events)
 * @param cartProductIds - Optional list of product IDs currently in the cart.
 *   Required for COMBO_PRICE events to evaluate bundle qualification.
 *   When undefined (storefront context), COMBO_PRICE events are skipped.
 * @returns The winning event's effective price and name, or null if no event applies
 */
export async function resolveEffectivePrice(
  variantId: string,
  storeId: string,
  cartProductIds?: string[],
): Promise<EffectivePriceResult | null> {
  const now = new Date();

  // Step 1: Fetch the variant's price and the product's allowPromotions flag
  const variant = await prisma.productVariant.findUnique({
    where: { id: variantId },
    select: {
      price: true,
      product: {
        select: {
          id: true,
          allowPromotions: true,
        },
      },
    },
  });

  if (!variant) return null;

  // Step 2: Hard exclusion — products with allowPromotions=false
  if (!variant.product.allowPromotions) {
    return null;
  }

  const variantPrice = variant.price.toNumber();
  const productId = variant.product.id;

  // Step 3: Fetch all currently-running events for the store
  const runningEvents = await prisma.saleEvent.findMany({
    where: {
      storeId,
      status: SaleEventStatus.ACTIVE,
      startAt: { lte: now },
      OR: [{ endAt: null }, { endAt: { gt: now } }],
    },
    include: {
      saleEventProducts: {
        select: { productId: true },
      },
      bundle: {
        include: {
          items: {
            select: { productId: true },
          },
        },
      },
    },
  });

  return evaluateRunningEventsForVariant(variantPrice, productId, runningEvents, cartProductIds);
}

/**
 * Evaluate Running Events For Variant
 *
 * Pure function — given a variant's list price, its product ID, and an
 * already-fetched list of currently-running SaleEvents, applies the exact
 * same qualification/compute rules as `resolveEffectivePrice` (ALL_STORE,
 * SPECIFIC_PRODUCTS, BUNDLE+COMBO_PRICE, Best Deal Wins) without doing any
 * DB access itself. Extracted so a batch resolver can evaluate many variants
 * against one shared fetch of running events instead of querying per variant.
 */
export function evaluateRunningEventsForVariant(
  variantPrice: number,
  productId: string,
  runningEvents: RunningEventForPricing[],
  cartProductIds?: string[],
): EffectivePriceResult | null {
  const qualifyingEvents: Array<{ effectivePrice: number; eventName: string }> = [];

  for (const event of runningEvents) {
    const valueNum = event.value.toNumber();
    let finalPrice: number | null = null;

    if (event.scope === SaleEventScope.ALL_STORE) {
      // ALL_STORE: applies to all products with allowPromotions=true (already checked)
      finalPrice = computePrice(event.discountType, variantPrice, valueNum);
    } else if (event.scope === SaleEventScope.SPECIFIC_PRODUCTS) {
      // SPECIFIC_PRODUCTS: only if the variant's product is explicitly listed
      const isTargeted = event.saleEventProducts.some((sep) => sep.productId === productId);
      if (isTargeted) {
        finalPrice = computePrice(event.discountType, variantPrice, valueNum);
      }
    } else if (event.scope === SaleEventScope.BUNDLE && event.discountType === SaleEventDiscountType.COMBO_PRICE) {
      // BUNDLE + COMBO_PRICE: skip when cartProductIds is undefined (storefront context)
      if (!cartProductIds) continue;

      // Check that all bundle product IDs are present in the cart
      const bundleProductIds = event.bundle?.items.map((bi) => bi.productId) ?? [];
      const allBundleProductsInCart = bundleProductIds.every((pid) =>
        cartProductIds.includes(pid),
      );

      if (allBundleProductsInCart && bundleProductIds.length > 0) {
        finalPrice = valueNum; // COMBO_PRICE: value is the combo price itself
      }
    }

    if (finalPrice !== null) {
      qualifyingEvents.push({
        effectivePrice: finalPrice,
        eventName: event.name,
      });
    }
  }

  if (qualifyingEvents.length === 0) return null;

  // Best Deal Wins: return the event with the lowest effective price
  const winner = qualifyingEvents.reduce((best, current) =>
    current.effectivePrice < best.effectivePrice ? current : best,
  );

  return winner;
}

/**
 * Compute the effective price for a given discount type.
 * PERCENTAGE: variantPrice * (1 - value / 100)
 * FIXED_PRICE: value
 * COMBO_PRICE: handled separately before calling this function
 */
function computePrice(
  discountType: SaleEventDiscountType,
  variantPrice: number,
  value: number,
): number {
  if (discountType === SaleEventDiscountType.PERCENTAGE) {
    return variantPrice * (1 - value / 100);
  }
  // FIXED_PRICE (and fallback)
  return value;
}
