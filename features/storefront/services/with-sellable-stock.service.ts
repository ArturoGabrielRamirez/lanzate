import { getStorefrontAvailabilityData } from '@/features/storefront/orders/data/get-storefront-availability.data';
import type { StorefrontProduct } from '@/features/storefront/types/storefront.types';
import { computeIsOutOfStock, computeIsVariantOutOfStock } from '@/features/storefront/utils/mapping';

/**
 * With Sellable Stock
 *
 * Fills `isOutOfStock` on already-mapped storefront products and their
 * variants from the online availability (M25) — one batch read for the whole
 * grid, the same numbers the product page and the checkout use. Display-only:
 * if the read fails the products are returned unchanged (no "Sin stock"
 * badges) and the grid refreshes them live in the browser anyway.
 */
export async function withSellableStock(
    products: StorefrontProduct[],
    storeId: string,
): Promise<StorefrontProduct[]> {
    const variantIds = products.flatMap((product) => product.variants.map((variant) => variant.id));
    if (variantIds.length === 0) return products;

    const availability = await getStorefrontAvailabilityData(variantIds, storeId).catch(() => null);
    if (!availability) return products;

    return products.map((product) => ({
        ...product,
        isOutOfStock: computeIsOutOfStock(product, availability),
        variants: product.variants.map((variant) => ({
            ...variant,
            isOutOfStock: computeIsVariantOutOfStock(variant.id, availability),
        })),
    }));
}
