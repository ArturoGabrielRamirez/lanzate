import type { StorefrontProduct } from '@/features/storefront/types/storefront.types';

export const PREVIEW_MOCK_PRODUCTS: StorefrontProduct[] = [
    {
        id: 'preview-1',
        name: 'Producto de ejemplo',
        slug: 'producto-de-ejemplo',
        isNew: true,
        isFeatured: true,
        isOutOfStock: false,
        images: [],
        variants: [{ id: 'preview-v1', price: 1500, attributeValues: [], isOutOfStock: false }],
    },
    {
        id: 'preview-2',
        name: 'Artículo destacado',
        slug: 'articulo-destacado',
        isNew: false,
        isFeatured: true,
        isOutOfStock: false,
        images: [],
        variants: [{ id: 'preview-v2', price: 2999, activeEventPrice: 2499, activeEventName: 'Hot Sale', attributeValues: [], isOutOfStock: false }],
    },
    {
        id: 'preview-3',
        name: 'Producto popular',
        slug: 'producto-popular',
        isNew: false,
        isFeatured: true,
        isOutOfStock: false,
        images: [],
        variants: [{ id: 'preview-v3', price: 899, attributeValues: [], isOutOfStock: false }],
    },
    {
        id: 'preview-4',
        name: 'Oferta especial',
        slug: 'oferta-especial',
        isNew: true,
        isFeatured: true,
        isOutOfStock: false,
        images: [],
        variants: [{ id: 'preview-v4', price: 4500, activeEventPrice: 3999, activeEventName: 'Hot Sale', attributeValues: [], isOutOfStock: false }],
    },
];
