import { Suspense } from "react";

import { DetailPageLayout } from "@/features/global/components/detail-page-layout";
import { ProductAdminVariantsFetcher } from "@/features/products/components/admin-detail/product-admin-variants-fetcher";
import { ProductAdminImagesSkeleton } from "@/features/products/components/admin-detail/skeletons/product-admin-images-skeleton";
import { ProductAdminInfoSkeleton } from "@/features/products/components/admin-detail/skeletons/product-admin-info-skeleton";
import { ProductAdminVariantsSkeleton } from "@/features/products/components/admin-detail/skeletons/product-admin-variants-skeleton";
import { VariantDetailActionsFetcher } from "@/features/products/components/admin-detail/variant-detail-actions-fetcher";
import { VariantDetailInfoFetcher } from "@/features/products/components/admin-detail/variant-detail-info-fetcher";
import { VariantHeroFetcher } from "@/features/products/components/admin-detail/variant-hero-fetcher";
import { VariantIdentifiersFetcher } from "@/features/products/components/admin-detail/variant-identifiers-fetcher";
import { VariantInventoryFetcher } from "@/features/products/components/admin-detail/variant-inventory-fetcher";
import type { VariantAdminDetailLayoutProps } from "@/features/products/types/components";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";

/**
 * VariantAdminDetailLayout
 *
 * Async server component — main layout for the admin variant detail page,
 * built on the shared DetailPageLayout (left = core variant data card with
 * the parent product's timeline embedded as subheader; right = stacked
 * support cards; bottom = sibling variants list).
 */
export async function VariantAdminDetailLayout({
  variantId,
  productId,
  subdomain,
}: VariantAdminDetailLayoutProps) {
  return (
    <DetailPageLayout
      leftColumn={
        <Suspense fallback={<ProductAdminInfoSkeleton />}>
          <VariantDetailInfoFetcher variantId={variantId} productId={productId} subdomain={subdomain} />
        </Suspense>
      }
      rightColumn={
        <>
          <Suspense fallback={<ProductAdminImagesSkeleton />}>
            <VariantHeroFetcher productId={productId} subdomain={subdomain} />
          </Suspense>
          <Suspense fallback={<Skeleton className="h-56 w-full rounded-xl" />}>
            <VariantIdentifiersFetcher variantId={variantId} subdomain={subdomain} />
          </Suspense>
          <Suspense fallback={<Skeleton className="h-56 w-full rounded-xl" />}>
            <VariantInventoryFetcher variantId={variantId} subdomain={subdomain} />
          </Suspense>
          <Suspense fallback={<Skeleton className="h-40 w-full rounded-xl" />}>
            <VariantDetailActionsFetcher variantId={variantId} subdomain={subdomain} />
          </Suspense>
        </>
      }
      bottomSection={
        <Suspense fallback={<ProductAdminVariantsSkeleton />}>
          <ProductAdminVariantsFetcher
            productId={productId}
            subdomain={subdomain}
            excludeVariantId={variantId}
          />
        </Suspense>
      }
    />
  );
}
