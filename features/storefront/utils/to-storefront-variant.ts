import type { StorefrontAvailability } from '@/features/storefront/types/storefront-availability.types'
import type { StorefrontVariant } from '@/features/storefront/types/storefront.types'

/** A product-page variant as loaded on the server, before it reaches the browser. */
export type StorefrontVariantSource = Pick<StorefrontVariant, 'id' | 'productId' | 'sku' | 'price' | 'attributeValues'>

/**
 * Builds what the product page sends to the browser for one variant (A6):
 * only the fields the variant selector and "Add to cart" use. Cost, barcode
 * and per-branch stock never leave the server — only the online availability
 * (total and per-order cap, M25), from getStorefrontAvailabilityData.
 */
export function toStorefrontVariant(
  variant: StorefrontVariantSource,
  availability: StorefrontAvailability | undefined,
  eventPrice?: { effectivePrice: number; eventName: string | null } | null,
): StorefrontVariant {
  return {
    id: variant.id,
    productId: variant.productId,
    sku: variant.sku,
    price: variant.price,
    attributeValues: variant.attributeValues,
    activeEventPrice: eventPrice?.eventName ? eventPrice.effectivePrice : null,
    activeEventName: eventPrice?.eventName ?? null,
    // A variant the data didn't return (shouldn't happen) is shown as sold out, never as unlimited
    availability: availability ?? { tracked: true, total: 0, maxPerOrder: 0, lowStockThreshold: 0 },
  }
}
