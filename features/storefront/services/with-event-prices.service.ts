import { resolveEffectivePricesBatch } from '@/features/sale-events/services/resolve-effective-prices-batch.service';
import type { StorefrontProduct } from '@/features/storefront/types/storefront.types';

/**
 * With Event Prices
 *
 * Fills `activeEventPrice` / `activeEventName` on every variant of already-mapped
 * storefront products, using the single price rule (one batch query for the whole
 * grid). Display-only: if resolution fails the products are returned unchanged,
 * showing the list price — the order is always re-priced server-side anyway.
 */
export async function withEventPrices(
    products: StorefrontProduct[],
    storeId: string,
): Promise<StorefrontProduct[]> {
    const items = products.flatMap((product) =>
        product.variants.map((variant) => ({ variantId: variant.id, productId: product.id })),
    );
    if (items.length === 0) return products;

    const prices = await resolveEffectivePricesBatch(items, storeId).catch(() => null);
    if (!prices) return products;

    return products.map((product) => ({
        ...product,
        variants: product.variants.map((variant) => {
            const resolved = prices.get(variant.id);
            return {
                ...variant,
                activeEventPrice: resolved?.saleEventId ? resolved.effectivePrice : null,
                activeEventName: resolved?.saleEventId ? resolved.eventName : null,
            };
        }),
    }));
}
