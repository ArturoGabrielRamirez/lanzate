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
 * Final price = the cheapest between the list price and the best candidate
 * running at `at`. Candidates are:
 * - each campaign alone;
 * - the chain of every combinable campaign (D1), when two or more apply:
 *   their percentages multiply (listPrice × (1 − a/100) × (1 − b/100) …),
 *   rounded to cents once, at the end.
 *
 * - honoredEventIds (offline replays, M8): those campaigns count even if they are
 *   no longer ACTIVE, as long as their dates covered `at`.
 * - Products with allowPromotions=false always get the list price.
 * - SPECIFIC_PRODUCTS applies to whole products (every variant, including new
 *   ones) and to picked variants (only those).
 * - PERCENTAGE: listPrice × (1 − value/100), rounded to cents per unit.
 * - FIXED_PRICE: value. Never chained, even if saved as combinable.
 * - COMBO_PRICE: ignored — combos are disabled until bundle proration exists.
 * - A candidate whose price is >= the list price is discarded (it never raises a price).
 * - The result never goes below 0.
 * - Ties between single campaigns go to the one that ends first, then to the
 *   one created first, so the displayed name is stable. A tie between a single
 *   campaign and the chain goes to the single one (fewer names on the ticket).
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
  honoredEventIds = [],
}: EffectivePriceInput): EffectivePriceResolution {
  const listCents = toCents(listPrice);
  const noCampaign = resolution(listCents, listCents, []);

  if (!allowPromotions) return noCampaign;

  const applicable = events.filter(
    (event) => isRunningAt(event, at, honoredEventIds.includes(event.id)) && appliesToVariant(event, productId, variantId),
  );

  let winner: { cents: number; event: RunningEventForPricing } | null = null;

  for (const event of applicable) {
    const cents = computeCampaignCents(event, listCents);
    if (cents === null || cents >= listCents) continue;

    if (!winner || cents < winner.cents || (cents === winner.cents && winsTie(event, winner.event))) {
      winner = { cents, event };
    }
  }

  const chain = applicable.filter(isChainable);
  if (chain.length >= 2) {
    const chainCents = computeChainCents(chain, listCents);
    if (chainCents < listCents && (!winner || chainCents < winner.cents)) {
      return resolution(listCents, chainCents, chain);
    }
  }

  return winner ? resolution(listCents, winner.cents, [winner.event]) : noCampaign;
}

function resolution(listCents: number, cents: number, applied: RunningEventForPricing[]): EffectivePriceResolution {
  const appliedEvents = applied.map((event) => ({ id: event.id, name: event.name }));
  return {
    listPrice: fromCents(listCents),
    effectivePrice: fromCents(cents),
    eventName: appliedEvents.length > 0 ? appliedEvents.map((event) => event.name).join(' + ') : null,
    saleEventIds: appliedEvents.map((event) => event.id),
    appliedEvents,
  };
}

/** Only percentage campaigns chain — a fixed price means "this costs X", never "X minus more". */
function isChainable(event: RunningEventForPricing): boolean {
  return event.combinable && event.discountType === SaleEventDiscountType.PERCENTAGE;
}

/** Chained percentages over the list price, rounded to cents once. */
function computeChainCents(chain: RunningEventForPricing[], listCents: number): number {
  const rawCents = chain.reduce((cents, event) => (cents * (100 - Number(event.value))) / 100, listCents);
  return Math.max(0, toCentsFromRaw(rawCents));
}

/** `honored` skips the status check only — paused or ended after an offline sale (M8). */
function isRunningAt(event: RunningEventForPricing, at: Date, honored = false): boolean {
  return (
    (honored || event.status === SaleEventStatus.ACTIVE) &&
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
