import type { AnyPageSection } from '@/features/storefront/types/storefront-sections.types';

export const STOREFRONT_FEATURED_MAX_ITEMS = 5;

/**
 * Hard cap on rendered CARDS in the featured/latest-products landing
 * section, independent of the merchant-configurable `maxItems` (which caps
 * products fetched, not cards shown) — a product with several variants can
 * expand into more cards than products fetched, so this bounds that too.
 */
export const FEATURED_PRODUCTS_MAX_CARDS = 5;

export const STOREFRONT_DEFAULT_HOME_SECTIONS: AnyPageSection[] = [
    {
        id: 'hero',
        type: 'hero',
        enabled: true,
        order: 0,
        settings: {
            showCoverImage: true,
        },
    },
    {
        id: 'tagline',
        type: 'text-block',
        enabled: true,
        order: 1,
        settings: {
            content: '',
            alignment: 'center',
        },
    },
    {
        id: 'featured-products',
        type: 'featured-products',
        enabled: true,
        order: 2,
        settings: {
            maxItems: STOREFRONT_FEATURED_MAX_ITEMS,
        },
    },
    {
        id: 'promotions',
        type: 'promotions',
        enabled: true,
        order: 3,
        settings: {},
    },
];
