import type { StorefrontVariant } from '@/features/storefront/types/storefront.types'

/** A product-page variant as loaded on the server, before it reaches the browser. */
export type StorefrontVariantSource = Pick<StorefrontVariant, 'id' | 'productId' | 'sku' | 'price' | 'attributeValues'> & {
  inventory: { quantity: number; lowStockThreshold: number }[]
}

/**
 * Builds what the product page sends to the browser for one variant (A6):
 * only the fields the variant selector and "Add to cart" use. Cost, barcode
 * and per-branch stock never leave the server — the stock line only needs
 * the total across branches and the first row's low-stock threshold.
 */
export function toStorefrontVariant(
  variant: StorefrontVariantSource,
  eventPrice?: { effectivePrice: number; eventName: string | null } | null,
): StorefrontVariant {
  const stock =
    variant.inventory.length > 0
      ? {
          quantity: variant.inventory.reduce((sum, row) => sum + row.quantity, 0),
          lowStockThreshold: variant.inventory[0].lowStockThreshold,
        }
      : null

  return {
    id: variant.id,
    productId: variant.productId,
    sku: variant.sku,
    price: variant.price,
    attributeValues: variant.attributeValues,
    activeEventPrice: eventPrice?.eventName ? eventPrice.effectivePrice : null,
    activeEventName: eventPrice?.eventName ?? null,
    stock,
  }
}
