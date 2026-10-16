import type { StorefrontProduct } from "@/features/storefront/types/storefront.types";
import type { ProductListItem } from "@/features/products/types";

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
