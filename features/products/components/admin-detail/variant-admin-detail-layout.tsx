import { Suspense } from 'react';

import { ProductAdminImagesFetcher } from '@/features/products/components/admin-detail/product-admin-images-fetcher';
import { ProductAdminVariantsFetcher } from '@/features/products/components/admin-detail/product-admin-variants-fetcher';
import { ProductAdminImagesSkeleton } from '@/features/products/components/admin-detail/skeletons/product-admin-images-skeleton';
import { ProductAdminInfoSkeleton } from '@/features/products/components/admin-detail/skeletons/product-admin-info-skeleton';
import { ProductAdminVariantsSkeleton } from '@/features/products/components/admin-detail/skeletons/product-admin-variants-skeleton';
import { VariantAdminDetailFetcher } from '@/features/products/components/admin-detail/variant-admin-detail-fetcher';
import type { VariantAdminDetailLayoutProps } from '@/features/products/types/components';

/**
 * VariantAdminDetailLayout
 *
 * Async server component — main layout for the admin variant detail page.
 * Mirrors the product detail layout: images left, variant info right, variants list below.
 *
 * 1. Header section — product image gallery (left) + variant info (right)
 * 2. Other variants of the same product (full width, below)
 */
export async function VariantAdminDetailLayout({ variantId, productId, subdomain }: VariantAdminDetailLayoutProps) {
  return (
    <div className="flex flex-col gap-8">
      <div className="grid grid-cols-1 gap-4 lg:gap-6 md:grid-cols-2">
        {/* Left: product images (same as product detail page) */}
        <Suspense fallback={<ProductAdminImagesSkeleton />}>
          <ProductAdminImagesFetcher productId={productId} subdomain={subdomain} />
        </Suspense>

        {/* Right: variant info panel */}
        <Suspense fallback={<ProductAdminInfoSkeleton />}>
          <VariantAdminDetailFetcher variantId={variantId} productId={productId} subdomain={subdomain} />
        </Suspense>
      </div>

      {/* Bottom: all variants of the same product */}
      <Suspense fallback={<ProductAdminVariantsSkeleton />}>
        <ProductAdminVariantsFetcher productId={productId} subdomain={subdomain} excludeVariantId={variantId} />
      </Suspense>
    </div>
  );
}
