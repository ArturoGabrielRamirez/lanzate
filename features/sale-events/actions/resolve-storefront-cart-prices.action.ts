'use server';

/**
 * Resolve Storefront Cart Prices Action
 *
 * Public, unauthenticated action that reconciles a buyer's local cart
 * against currently-running SaleEvents. Used when the checkout page mounts
 * so the sidebar shows the price the order will actually be created with —
 * the cart itself is a localStorage snapshot that can be days old and never
 * revalidates on its own. Never the source of truth for what gets charged;
 * that's resolved again, independently, at order creation time.
 */

import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { resolveEffectivePricesBatch } from '@/features/sale-events/services/resolve-effective-prices-batch.service';
import type { ResolveStorefrontCartPricesInput } from '@/features/sale-events/types';
import type { CartPriceSync } from '@/features/storefront/types/cart.types';

export async function resolveStorefrontCartPricesAction(input: ResolveStorefrontCartPricesInput) {
    return actionWrapper(async () => {
        const { storeId, items } = input;

        // Only the pair: the resolver's offline-only fields (key, honoredEventIds) never come from a buyer
        const resolved = await resolveEffectivePricesBatch(
            items.map(({ variantId, productId }) => ({ variantId, productId })),
            storeId,
        );

        // Skip variants the resolver couldn't find (e.g. deleted since being added to
        // the cart) — never overwrite a known price with a fabricated one.
        const updates: CartPriceSync[] = items.flatMap((item) => {
            const result = resolved.get(item.variantId);
            if (!result) return [];
            return [{
                variantId: item.variantId,
                unitPrice: result.effectivePrice,
                listPrice: result.listPrice,
                eventName: result.eventName,
                saleEventIds: result.saleEventIds,
            }];
        });

        return formatSuccess('success.saleEvents.fetched', updates);
    });
}
