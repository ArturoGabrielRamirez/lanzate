import { Suspense } from 'react';

import { ProductAdminImagesFetcher } from '@/features/products/components/admin-detail/product-admin-images-fetcher';
import { ProductAdminInfoFetcher } from '@/features/products/components/admin-detail/product-admin-info-fetcher';
/* import { ProductAdminSectionsFetcher } from '@/features/products/components/admin-detail/product-admin-sections-fetcher'; */
import { ProductAdminVariantsFetcher } from '@/features/products/components/admin-detail/product-admin-variants-fetcher';
import { ProductAdminImagesSkeleton } from '@/features/products/components/admin-detail/skeletons/product-admin-images-skeleton';
import { ProductAdminInfoSkeleton } from '@/features/products/components/admin-detail/skeletons/product-admin-info-skeleton';
/* import { ProductAdminSectionsSkeleton } from '@/features/products/components/admin-detail/skeletons/product-admin-sections-skeleton'; */
import { ProductAdminVariantsSkeleton } from '@/features/products/components/admin-detail/skeletons/product-admin-variants-skeleton';
import type { ProductAdminDetailContentProps } from '@/features/products/types/components';

/**
 * ProductAdminDetailContent
 *
 * Async server component — main layout for the admin product detail page.
 * Each section is independently wrapped in Suspense so images, info, and
 * variants can load in parallel, each showing its own skeleton while fetching.
 *
 * 1. Header section — image gallery (left) + product info (right)
 * 2. Variants list (no tabs)
 */
export async function ProductAdminDetailContent({ productId, subdomain }: ProductAdminDetailContentProps) {
  return (
    <div className="flex flex-col gap-8">
      {/* Header: images (left on desktop) + info (right on desktop)
          On mobile: info appears first, images grid below — achieved via CSS order. */}
      <div className="grid grid-cols-1 gap-4 lg:gap-6 md:grid-cols-2">
        <Suspense fallback={<ProductAdminImagesSkeleton />}>
          <ProductAdminImagesFetcher productId={productId} subdomain={subdomain} />
        </Suspense>
        <Suspense fallback={<ProductAdminInfoSkeleton />}>
          <ProductAdminInfoFetcher productId={productId} subdomain={subdomain} />
        </Suspense>
      </div>

      {/* Detail sections: Attributes, Physical Details, SEO & Web */}
      {/* <Suspense fallback={<ProductAdminSectionsSkeleton />}>
        <ProductAdminSectionsFetcher productId={productId} subdomain={subdomain} />
      </Suspense> */}

      {/* Variants list (no tabs) */}
      <Suspense fallback={<ProductAdminVariantsSkeleton />}>
        <ProductAdminVariantsFetcher productId={productId} subdomain={subdomain} />
      </Suspense>
    </div>
  );
}
