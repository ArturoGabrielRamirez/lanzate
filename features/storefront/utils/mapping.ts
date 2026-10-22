import type { ProductListItem, SerializedProductVariant } from "@/features/products/types";
import type { StorefrontProduct, StorefrontVariantCardData } from "@/features/storefront/types/storefront.types";

/**
 * Determines whether a product has zero availability across all its
 * active (non-archived) branches.
 *
 * Business rule:
 * - `product.trackInventory === false` → never out of stock (unlimited offer).
 * - A variant with its own `trackInventory === false` ("Stock ilimitado")
 *   is always available — its absence of inventory rows never counts
 *   against the product, and its presence alone keeps the product in stock.
 * - Otherwise, out of stock only when the sum of `quantity` across all
 *   *tracked* variants' inventory rows, considering only branches where
 *   `branchDeletedAt === null`, is exactly 0.
 *
 * Archived branches are deliberately excluded here so this indicator stays
 * correct even though the pre-existing `totalStock` field (used elsewhere,
 * e.g. the merchant dashboard) still sums archived branches too — that is a
 * separate, pre-existing issue intentionally left untouched by this fix.
 */
export function computeIsOutOfStock(product: ProductListItem): boolean {
    if (!product.trackInventory) return false;
    // No variants to evaluate — not enough information to call it "out of stock".
    if (product.variants.length === 0) return false;

    if (product.variants.some((v) => !v.trackInventory)) return false;

    const activeStock = product.variants.reduce((sum, variant) => {
        const variantActiveStock = variant.inventory.reduce((variantSum, inv) => {
            if (inv.branchDeletedAt !== null) return variantSum;
            return variantSum + inv.quantity;
        }, 0);
        return sum + variantActiveStock;
    }, 0);

    return activeStock === 0;
}

/**
 * Same rule as computeIsOutOfStock, scoped to a single variant instead of
 * aggregating across siblings — used when a variant gets its own card (see
 * flattenToVariantCards) and needs its own stock badge, independent of
 * whether other variants of the same product are in stock.
 */
export function computeIsVariantOutOfStock(product: ProductListItem, variant: SerializedProductVariant): boolean {
    if (!product.trackInventory) return false;
    if (!variant.trackInventory) return false;

    const activeStock = variant.inventory.reduce((sum, inv) => {
        if (inv.branchDeletedAt !== null) return sum;
        return sum + inv.quantity;
    }, 0);

    return activeStock === 0;
}

/**
 * Maps a full product object (as returned by the data layer/Prisma)
 * to the minimal StorefrontProduct interface used by storefront components.
 */
export function mapProductToStorefront(product: ProductListItem): StorefrontProduct {
    return {
        id: product.id,
        name: product.name,
        slug: product.slug,
        isNew: product.isNew,
        isOnSale: product.isOnSale,
        isFeatured: product.isFeatured,
        isOutOfStock: computeIsOutOfStock(product),
        images: product.images.map((img) => ({
            url: img.url,
            altText: img.altText,
            isPrimary: img.isPrimary,
        })),
        variants: product.variants.map((v) => ({
            id: v.id,
            price: v.price.toString(),
            promotionalPrice: v.promotionalPrice?.toString() ?? null,
            activeEventPrice: null,
            activeEventName: null,
            attributeValues: v.attributeValues ?? [],
            isOutOfStock: computeIsVariantOutOfStock(product, v),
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
                promotionalPrice: variant.promotionalPrice,
                activeEventPrice: variant.activeEventPrice,
                activeEventName: variant.activeEventName,
                attributeLabel: variant.attributeValues.length > 0
                    ? variant.attributeValues.map((av) => av.value).join(' / ')
                    : null,
                imageUrl: imageAttribute?.value ?? fallbackImage?.url ?? null,
                imageAlt: imageAttribute ? product.name : fallbackImage?.altText ?? null,
                isOutOfStock: variant.isOutOfStock,
                isNew: product.isNew,
                isOnSale: product.isOnSale,
                isFeatured: product.isFeatured,
            };
        });
    });
}
