import { Suspense } from 'react';

import { ProductAdminDetailInfo } from '@/features/products/components/admin-detail/product-admin-detail-info';
import { ProductImageGallery } from '@/features/products/components/product-image-gallery';
import type { ProductAdminDetailHeaderProps } from '@/features/products/types/components';

/**
 * ProductAdminDetailHeader
 *
 * Two-column layout: product images on the left, basic product info on the right.
 * Stacks vertically on mobile.
 */
export function ProductAdminDetailHeader({ product, productId, subdomain }: ProductAdminDetailHeaderProps) {
  return (
    <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
      {/* Left: Image gallery — capped height so variants are visible without scrolling */}
      <Suspense fallback={
        <div className="aspect-video w-full animate-pulse rounded-xl bg-muted" />
      }>
        <div className="max-h-105 overflow-hidden">
          <ProductImageGallery
            images={product.images}
            productName={product.name}
          />
        </div>
      </Suspense>

      {/* Right: Product info */}
      <ProductAdminDetailInfo product={product} productId={productId} subdomain={subdomain} />
    </div>
  );
}
