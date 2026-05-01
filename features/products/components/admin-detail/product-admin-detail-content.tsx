import { Package } from "lucide-react";
import { Suspense } from "react";

import { ProductAdminImagesFetcher } from "@/features/products/components/admin-detail/product-admin-images-fetcher";
import { ProductAdminInfoFetcher } from "@/features/products/components/admin-detail/product-admin-info-fetcher";
import { ProductAdminTimelineFetcher } from "@/features/products/components/admin-detail/product-admin-timeline-fetcher";
import { ProductAdminVariantsFetcher } from "@/features/products/components/admin-detail/product-admin-variants-fetcher";
import { ProductAdminImagesSkeleton } from "@/features/products/components/admin-detail/skeletons/product-admin-images-skeleton";
import { ProductAdminInfoSkeleton } from "@/features/products/components/admin-detail/skeletons/product-admin-info-skeleton";
import { ProductAdminVariantsSkeleton } from "@/features/products/components/admin-detail/skeletons/product-admin-variants-skeleton";
import type { ProductAdminDetailContentProps } from "@/features/products/types/components";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";
import { StoreDetailPageHeader } from "@/features/stores/components/store-detail-page-header";

/**
 * ProductAdminDetailContent
 *
 * Main layout for the admin product detail page.
 * Shell: header → timeline → 2-col grid (hero | right column) → variants.
 * Each section fetches independently behind its own Suspense boundary.
 */
export async function ProductAdminDetailContent({
  productId,
  subdomain,
  locale,
  productName,
  additionalCrumbs,
}: ProductAdminDetailContentProps) {
  return (
    <>
      <StoreDetailPageHeader
        locale={locale}
        subdomain={subdomain}
        title={productName}
        icon={<Package className="size-4" />}
        additionalCrumbs={additionalCrumbs}
      />

      <div className="flex flex-col gap-5">
        <Suspense fallback={<Skeleton className="h-14 w-full rounded-xl" />}>
          <ProductAdminTimelineFetcher
            productId={productId}
            subdomain={subdomain}
          />
        </Suspense>

        <div className="grid grid-cols-1 xl:grid-cols-[1.1fr_1.4fr] gap-4 xl:gap-6 items-start">
          <Suspense fallback={<ProductAdminImagesSkeleton />}>
            <ProductAdminImagesFetcher
              productId={productId}
              subdomain={subdomain}
            />
          </Suspense>
          <Suspense fallback={<ProductAdminInfoSkeleton />}>
            <ProductAdminInfoFetcher
              productId={productId}
              subdomain={subdomain}
            />
          </Suspense>
        </div>

        <Suspense fallback={<ProductAdminVariantsSkeleton />}>
          <ProductAdminVariantsFetcher
            productId={productId}
            subdomain={subdomain}
          />
        </Suspense>
      </div>
    </>
  );
}
