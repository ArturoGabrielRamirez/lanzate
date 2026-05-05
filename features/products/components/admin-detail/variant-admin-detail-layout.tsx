import { Suspense } from "react";

import { ProductAdminImagesFetcher } from "@/features/products/components/admin-detail/product-admin-images-fetcher";
import { ProductAdminTimelineFetcher } from "@/features/products/components/admin-detail/product-admin-timeline-fetcher";
import { ProductAdminVariantsFetcher } from "@/features/products/components/admin-detail/product-admin-variants-fetcher";
import { ProductAdminImagesSkeleton } from "@/features/products/components/admin-detail/skeletons/product-admin-images-skeleton";
import { ProductAdminInfoSkeleton } from "@/features/products/components/admin-detail/skeletons/product-admin-info-skeleton";
import { ProductAdminVariantsSkeleton } from "@/features/products/components/admin-detail/skeletons/product-admin-variants-skeleton";
import { VariantAdminDetailFetcher } from "@/features/products/components/admin-detail/variant-admin-detail-fetcher";
import type { VariantAdminDetailLayoutProps } from "@/features/products/types/components";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";

/**
 * VariantAdminDetailLayout
 *
 * Async server component — main layout for the admin variant detail page.
 * Mirrors the product detail layout:
 *   1. Full-width timeline (parent product status)
 *   2. xl 2-column grid: images left | identity + inventory cards right
 *   3. Full-width variants list (excludes current variant)
 */
export async function VariantAdminDetailLayout({
  variantId,
  productId,
  subdomain,
}: VariantAdminDetailLayoutProps) {
  return (
    <div className="flex flex-col gap-5">
      {/* Timeline — parent product status */}
      <Suspense fallback={<Skeleton className="h-14 w-full rounded-xl" />}>
        <ProductAdminTimelineFetcher
          productId={productId}
          subdomain={subdomain}
          mode="variant"
        />
      </Suspense>

      {/* Main grid: product images (left) + variant info cards (right) */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.1fr_1.4fr] gap-4 xl:gap-6">
        {/* Left: product images */}
        <Suspense fallback={<ProductAdminImagesSkeleton />}>
          <ProductAdminImagesFetcher
            productId={productId}
            subdomain={subdomain}
            mode="variant"
          />
        </Suspense>

        {/* Right: identity card + inventory card stacked */}
        <Suspense fallback={<ProductAdminInfoSkeleton />}>
          <VariantAdminDetailFetcher
            variantId={variantId}
            productId={productId}
            subdomain={subdomain}
          />
        </Suspense>
      </div>

      {/* Bottom: all other variants of the same product */}
      <Suspense fallback={<ProductAdminVariantsSkeleton />}>
        <ProductAdminVariantsFetcher
          productId={productId}
          subdomain={subdomain}
          excludeVariantId={variantId}
        />
      </Suspense>
    </div>
  );
}
