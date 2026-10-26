import { SaleEventDiscountType, SaleEventScope, SaleEventStatus } from '@/features/sale-events/types';
import type {
  EffectivePriceInput,
  EffectivePriceResolution,
  RunningEventForPricing,
} from '@/features/sale-events/types';

/**
 * Compute Effective Price
 *
 * The single campaign price rule. Every place that shows or charges a price
 * (POS cart, storefront grid/detail/checkout, storefront order) goes through it.
 *
 * Final price = the cheapest between the list price and the best campaign
 * running at `at`:
 * - Products with allowPromotions=false always get the list price.
 * - SPECIFIC_PRODUCTS applies to whole products (every variant, including new
 *   ones) and to picked variants (only those).
 * - PERCENTAGE: listPrice × (1 − value/100), rounded to cents per unit.
 * - FIXED_PRICE: value.
 * - COMBO_PRICE: ignored — combos are disabled until bundle proration exists.
 * - A campaign whose price is >= the list price is discarded (it never raises a price).
 * - The result never goes below 0.
 * - Ties go to the campaign that ends first, then to the one created first,
 *   so the displayed name is stable.
 *
 * Pure function — callers fetch the candidate events (see resolveEffectivePricesBatch).
 */
export function computeEffectivePrice({
  listPrice,
  productId,
  variantId,
  allowPromotions,
  events,
  at = new Date(),
}: EffectivePriceInput): EffectivePriceResolution {
  const listCents = toCents(listPrice);
  const noCampaign: EffectivePriceResolution = {
    listPrice: fromCents(listCents),
    effectivePrice: fromCents(listCents),
    eventName: null,
    saleEventId: null,
  };

  if (!allowPromotions) return noCampaign;

  let winner: { cents: number; event: RunningEventForPricing } | null = null;

  for (const event of events) {
    if (!isRunningAt(event, at) || !appliesToVariant(event, productId, variantId)) continue;

    const cents = computeCampaignCents(event, listCents);
    if (cents === null || cents >= listCents) continue;

    if (!winner || cents < winner.cents || (cents === winner.cents && winsTie(event, winner.event))) {
      winner = { cents, event };
    }
  }

  if (!winner) return noCampaign;

  return {
    listPrice: fromCents(listCents),
    effectivePrice: fromCents(winner.cents),
    eventName: winner.event.name,
    saleEventId: winner.event.id,
  };
}

function isRunningAt(event: RunningEventForPricing, at: Date): boolean {
  return (
    event.status === SaleEventStatus.ACTIVE &&
    event.startAt <= at &&
    (event.endAt === null || event.endAt > at)
  );
}

function appliesToVariant(event: RunningEventForPricing, productId: string, variantId: string): boolean {
  if (event.scope === SaleEventScope.ALL_STORE) return true;
  if (event.scope === SaleEventScope.SPECIFIC_PRODUCTS) {
    return (
      event.saleEventProducts.some((sep) => sep.productId === productId) ||
      event.saleEventVariants.some((sev) => sev.variantId === variantId)
    );
  }
  return false;
}

/** Campaign unit price in cents, or null when the discount type does not apply. */
function computeCampaignCents(event: RunningEventForPricing, listCents: number): number | null {
  const value = Number(event.value);

  if (event.discountType === SaleEventDiscountType.PERCENTAGE) {
    return Math.max(0, toCentsFromRaw((listCents * (100 - value)) / 100));
  }
  if (event.discountType === SaleEventDiscountType.FIXED_PRICE) {
    return Math.max(0, toCents(value));
  }
  return null;
}

/** True when `candidate` should beat `current` at the same price. */
function winsTie(candidate: RunningEventForPricing, current: RunningEventForPricing): boolean {
  const candidateEnd = candidate.endAt?.getTime() ?? Number.POSITIVE_INFINITY;
  const currentEnd = current.endAt?.getTime() ?? Number.POSITIVE_INFINITY;
  if (candidateEnd !== currentEnd) return candidateEnd < currentEnd;
  return candidate.createdAt.getTime() < current.createdAt.getTime();
}

function toCents(amount: number): number {
  return toCentsFromRaw(amount * 100);
}

/** Rounds a raw cent amount half-up, absorbing float noise (e.g. 28333.049999…). */
function toCentsFromRaw(rawCents: number): number {
  return Math.round(rawCents + 1e-6);
}

function fromCents(cents: number): number {
  return cents / 100;
}
