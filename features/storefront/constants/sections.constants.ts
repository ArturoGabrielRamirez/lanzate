import type { AnyPageSection } from '@/features/storefront/types/storefront-sections.types';

export const STOREFRONT_FEATURED_MAX_ITEMS = 5;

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
