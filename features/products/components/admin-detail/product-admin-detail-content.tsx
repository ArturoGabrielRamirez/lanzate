import { Suspense } from 'react';

import { ProductAdminDetailTabs } from '@/features/products/components/admin-detail/product-admin-detail-tabs';
import { ProductAdminImagesFetcher } from '@/features/products/components/admin-detail/product-admin-images-fetcher';
import { ProductAdminInfoFetcher } from '@/features/products/components/admin-detail/product-admin-info-fetcher';
import { ProductAdminVariantsFetcher } from '@/features/products/components/admin-detail/product-admin-variants-fetcher';
import { ProductAdminImagesSkeleton } from '@/features/products/components/admin-detail/skeletons/product-admin-images-skeleton';
import { ProductAdminInfoSkeleton } from '@/features/products/components/admin-detail/skeletons/product-admin-info-skeleton';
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
 * 2. Tabbed section — Variantes, Envío/Digital, Sucursales, Actividad
 */
export async function ProductAdminDetailContent({ productId, subdomain }: ProductAdminDetailContentProps) {
  return (
    <div className="flex flex-col gap-8">
      {/* Header: images (left on desktop) + info (right on desktop)
          On mobile: info appears first, images grid below — achieved via CSS order. */}
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        {/* Info: first in DOM → first on mobile; pushed to right column on desktop */}
        <div className="order-1 md:order-2">
          <Suspense fallback={<ProductAdminInfoSkeleton />}>
            <ProductAdminInfoFetcher productId={productId} subdomain={subdomain} />
          </Suspense>
        </div>

        {/* Images: second in DOM → below info on mobile (renders as small grid); left column on desktop */}
        <div className="order-2 md:order-1">
          <Suspense fallback={<ProductAdminImagesSkeleton />}>
            <ProductAdminImagesFetcher productId={productId} subdomain={subdomain} />
          </Suspense>
        </div>
      </div>

      {/* Tabbed sections */}
      <ProductAdminDetailTabs
        variantsContent={
          <Suspense fallback={<ProductAdminVariantsSkeleton />}>
            <ProductAdminVariantsFetcher productId={productId} subdomain={subdomain} />
          </Suspense>
        }
      />
    </div>
  );
}
