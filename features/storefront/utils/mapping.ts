import type { ProductListItem } from "@/features/products/types";
import type { StorefrontAvailabilityMap } from "@/features/storefront/types/storefront-availability.types";
import type { StorefrontProduct, StorefrontVariantCardData } from "@/features/storefront/types/storefront.types";
import { isStorefrontOutOfStock } from "@/features/storefront/utils/aggregate-storefront-availability";

/**
 * Whether a product shows "Sin stock" in the grid (M25): it has variants and
 * the buyer can't take a single unit of any of them online. Availability comes
 * from getStorefrontAvailabilityData (sellable units across the store's active
 * branches — reservations, held and expired lots already subtracted; untracked
 * products and variants are unlimited). A variant missing from the map is
 * treated as available: this is display-only and the checkout re-checks.
 */
export function computeIsOutOfStock(
    product: { variants: Array<{ id: string }> },
    availability: StorefrontAvailabilityMap,
): boolean {
    if (product.variants.length === 0) return false;
    return product.variants.every((variant) => isStorefrontOutOfStock(availability[variant.id]));
}

/**
 * Same rule as computeIsOutOfStock, scoped to a single variant — used when a
 * variant gets its own card (see flattenToVariantCards) and needs its own
 * stock badge, independent of whether other variants of the same product are
 * in stock.
 */
export function computeIsVariantOutOfStock(variantId: string, availability: StorefrontAvailabilityMap): boolean {
    return isStorefrontOutOfStock(availability[variantId]);
}

/**
 * Maps a full product object (as returned by the data layer/Prisma)
 * to the minimal StorefrontProduct interface used by storefront components.
 * Stock badges start empty — withSellableStock fills them (M25).
 */
export function mapProductToStorefront(product: ProductListItem): StorefrontProduct {
    return {
        id: product.id,
        name: product.name,
        slug: product.slug,
        isNew: product.isNew,
        isFeatured: product.isFeatured,
        isOutOfStock: false,
        images: product.images.map((img) => ({
            url: img.url,
            altText: img.altText,
            isPrimary: img.isPrimary,
        })),
        variants: product.variants.map((v) => ({
            id: v.id,
            price: v.price.toString(),
            activeEventPrice: null,
            activeEventName: null,
            attributeValues: v.attributeValues ?? [],
            isOutOfStock: false,
        })),
        lowestEventPrice: null,
        lowestEventName: null,
    };
}

/**
 * Maps multiple products to storefront products.
 */
export function mapProductsToStorefront(products: ProductListItem[]): StorefrontProduct[] {
    return products.map(mapProductToStorefront);
}

/**
 * Flattens products into one card per variant — the display unit for the
 * storefront grid (landing's featured section and /products both use this).
 * A simple product with a single variant still yields exactly one card,
 * identical to today's per-product behavior.
 */
export function flattenToVariantCards(products: StorefrontProduct[]): StorefrontVariantCardData[] {
    return products.flatMap((product) => {
        const fallbackImage = product.images.find((img) => img.isPrimary) ?? product.images[0] ?? null;

        return product.variants.map((variant) => {
            // An IMAGE-type attribute value (e.g. a color swatch photo) is a
            // real per-variant image the merchant already uploaded — prefer
            // it over the shared product image when present, since it's the
            // closest thing to a "variant image" this data model supports
            // without a schema change.
            const imageAttribute = variant.attributeValues.find((av) => av.attribute.type === 'IMAGE');

            return {
                productId: product.id,
                productSlug: product.slug,
                productName: product.name,
                variantId: variant.id,
                price: variant.price,
                activeEventPrice: variant.activeEventPrice,
                activeEventName: variant.activeEventName,
                attributeLabel: variant.attributeValues.length > 0
                    ? variant.attributeValues.map((av) => av.value).join(' / ')
                    : null,
                imageUrl: imageAttribute?.value ?? fallbackImage?.url ?? null,
                imageAlt: imageAttribute ? product.name : fallbackImage?.altText ?? null,
                isOutOfStock: variant.isOutOfStock,
                isNew: product.isNew,
                isFeatured: product.isFeatured,
            };
        });
    });
}
