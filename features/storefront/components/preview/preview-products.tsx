'use client';

import { StorefrontProductGrid } from '@/features/storefront/components/storefront-product-grid';
import { PREVIEW_MOCK_PRODUCTS } from '@/features/storefront/constants/preview-mock-data';

export function PreviewProducts() {
    return (
        <section className="py-10">
            <div className="container mx-auto px-4">
                <div className="mb-6 flex items-center justify-between">
                    <h2
                        className="text-xl font-semibold"
                        style={{ color: 'var(--sf-text)' }}
                    >
                        Productos destacados
                    </h2>
                    <span
                        className="text-sm font-medium"
                        style={{ color: 'var(--sf-primary)' }}
                    >
                        Ver todos →
                    </span>
                </div>
                <StorefrontProductGrid
                    products={PREVIEW_MOCK_PRODUCTS}
                    storeSubdomain="preview"
                    liveStock={false}
                />
            </div>
        </section>
    );
}
