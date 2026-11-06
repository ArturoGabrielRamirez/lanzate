/**
 * Resolve Effective Prices Batch Service
 *
 * The only service that resolves campaign-aware prices from the DB. Every
 * caller (POS cart, storefront grid/detail/checkout, storefront order) uses it,
 * directly or through resolveEffectivePrice.
 *
 * - Variants are looked up scoped to `storeId`; variants of another store are
 *   simply absent from the result.
 * - Campaigns are matched against the variant's own product, never the
 *   `productId` the caller sent (point 12: a variant sent with the id of a
 *   product on sale must not get that product's discount).
 * - Campaigns are those running at `at` (default: now).
 * - Offline replays (`options.offline`, M7 + M8): a campaign no longer running
 *   now only prices the lines whose till applied it (item.honoredEventIds) —
 *   citing it on one line never discounts another. Results are keyed by
 *   item.key so two lines of one variant can price differently.
 * - Each variant is priced with computeEffectivePrice, the single price rule.
 * - Pass `tx` to read inside an existing transaction.
 */

import { prisma } from '@/features/core';
import { getRunningEventsForStoreData } from '@/features/sale-events/data/get-running-events-for-store.data';
import { SaleEventStatus } from '@/features/sale-events/types';
import type {
  BatchPriceResolutionItem,
  BatchPriceResolutionResult,
  ResolveEffectivePricesOptions,
} from '@/features/sale-events/types';
import { computeEffectivePrice } from '@/features/sale-events/utils/compute-effective-price';

export async function resolveEffectivePricesBatch(
  items: BatchPriceResolutionItem[],
  storeId: string,
  options: ResolveEffectivePricesOptions = {},
): Promise<Map<string, BatchPriceResolutionResult>> {
  const result = new Map<string, BatchPriceResolutionResult>();
  if (items.length === 0) return result;

  const at = options.at ?? new Date();
  const client = options.tx ?? prisma;
  const variantIds = [...new Set(items.map((i) => i.variantId))];

  const [variants, runningEvents] = await Promise.all([
    client.productVariant.findMany({
      where: { id: { in: variantIds }, product: { storeId } },
      select: {
        id: true,
        price: true,
        productId: true,
        product: { select: { allowPromotions: true } },
      },
    }),
    getRunningEventsForStoreData(storeId, { at, tx: options.tx, offline: options.offline }),
  ]);

  const variantMap = new Map(variants.map((v) => [v.id, v]));

  const offline = options.offline;
  const runningNow = (event: (typeof runningEvents)[number]) =>
    !!offline &&
    event.status === SaleEventStatus.ACTIVE &&
    event.startAt <= offline.now &&
    (event.endAt === null || event.endAt > offline.now);

  for (const item of items) {
    const variant = variantMap.get(item.variantId);
    if (!variant) continue;

    const honoredEventIds = offline ? (item.honoredEventIds ?? []) : [];
    const events = offline
      ? runningEvents.filter((event) => runningNow(event) || honoredEventIds.includes(event.id))
      : runningEvents;

    result.set(
      item.key ?? item.variantId,
      computeEffectivePrice({
        listPrice: variant.price.toNumber(),
        productId: variant.productId,
        variantId: item.variantId,
        allowPromotions: variant.product.allowPromotions,
        events,
        at,
        honoredEventIds,
      }),
    );
  }

  return result;
}
