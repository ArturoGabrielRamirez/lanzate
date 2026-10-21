/**
 * Resolve Effective Prices Batch Service
 *
 * Resolves the effective (promo-aware) price for several variants at once
 * — one shared fetch of currently-running SaleEvents plus one batched
 * variant lookup, instead of calling `resolveEffectivePrice` N times.
 * Used by the storefront order creation flow, which needs to price an
 * entire cart in a single pass.
 *
 * Reuses `evaluateRunningEventsForVariant` (the exact qualification/compute
 * rules `resolveEffectivePrice` already uses) so there is one source of
 * truth for how a SaleEvent applies to a variant.
 */

import { prisma } from '@/features/core';
import { getRunningEventsForStoreData } from '@/features/sale-events/data/get-running-events-for-store.data';
import { evaluateRunningEventsForVariant } from '@/features/sale-events/services/resolve-effective-price.service';
import type { BatchPriceResolutionItem, BatchPriceResolutionResult } from '@/features/sale-events/types';

export async function resolveEffectivePricesBatch(
    items: BatchPriceResolutionItem[],
    storeId: string,
    cartProductIds?: string[],
): Promise<Map<string, BatchPriceResolutionResult>> {
    const result = new Map<string, BatchPriceResolutionResult>();
    if (items.length === 0) return result;

    const variantIds = [...new Set(items.map((i) => i.variantId))];

    const [variants, runningEvents] = await Promise.all([
        prisma.productVariant.findMany({
            where: { id: { in: variantIds } },
            select: {
                id: true,
                price: true,
                product: { select: { allowPromotions: true } },
            },
        }),
        getRunningEventsForStoreData(storeId),
    ]);

    const variantMap = new Map(variants.map((v) => [v.id, v]));

    for (const item of items) {
        const variant = variantMap.get(item.variantId);
        if (!variant) continue;

        const listPrice = variant.price.toNumber();

        if (!variant.product.allowPromotions) {
            result.set(item.variantId, { listPrice, effectivePrice: listPrice, eventName: null });
            continue;
        }

        const winner = evaluateRunningEventsForVariant(
            listPrice,
            item.productId,
            runningEvents,
            cartProductIds,
        );

        result.set(item.variantId, {
            listPrice,
            effectivePrice: winner?.effectivePrice ?? listPrice,
            eventName: winner?.eventName ?? null,
        });
    }

    return result;
}
