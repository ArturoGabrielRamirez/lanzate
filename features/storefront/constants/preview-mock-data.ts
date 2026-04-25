import type { StorefrontProduct } from '@/features/storefront/types/storefront.types';

export const PREVIEW_MOCK_PRODUCTS: StorefrontProduct[] = [
    {
        id: 'preview-1',
        name: 'Producto de ejemplo',
        slug: 'producto-de-ejemplo',
        isNew: true,
        isOnSale: false,
        isFeatured: true,
        images: [],
        variants: [{ price: 1500, promotionalPrice: null }],
    },
    {
        id: 'preview-2',
        name: 'Artículo destacado',
        slug: 'articulo-destacado',
        isNew: false,
        isOnSale: true,
        isFeatured: true,
        images: [],
        variants: [{ price: 2999, promotionalPrice: 2499 }],
    },
    {
        id: 'preview-3',
        name: 'Producto popular',
        slug: 'producto-popular',
        isNew: false,
        isOnSale: false,
        isFeatured: true,
        images: [],
        variants: [{ price: 899, promotionalPrice: null }],
    },
    {
        id: 'preview-4',
        name: 'Oferta especial',
        slug: 'oferta-especial',
        isNew: true,
        isOnSale: true,
        isFeatured: true,
        images: [],
        variants: [{ price: 4500, promotionalPrice: 3999 }],
    },
];
