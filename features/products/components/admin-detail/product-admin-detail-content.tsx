import { Package } from "lucide-react";
import { Suspense } from "react";

import { BatchListSkeleton } from "@/features/product-expiry/components/batch-list-skeleton";
import { BatchProductListFetcher } from "@/features/product-expiry/components/batch-product-list-fetcher";
import { BatchTabContent } from "@/features/product-expiry/components/batch-tab-content";
import { ProductAdminDetailTabs } from "@/features/products/components/admin-detail/product-admin-detail-tabs";
import { ProductAdminImagesFetcher } from "@/features/products/components/admin-detail/product-admin-images-fetcher";
import { ProductAdminInfoFetcher } from "@/features/products/components/admin-detail/product-admin-info-fetcher";
import { ProductAdminVariantsFetcher } from "@/features/products/components/admin-detail/product-admin-variants-fetcher";
import { ProductAdminImagesSkeleton } from "@/features/products/components/admin-detail/skeletons/product-admin-images-skeleton";
import { ProductAdminInfoSkeleton } from "@/features/products/components/admin-detail/skeletons/product-admin-info-skeleton";
import { ProductAdminVariantsSkeleton } from "@/features/products/components/admin-detail/skeletons/product-admin-variants-skeleton";
import type { ProductAdminDetailContentProps } from "@/features/products/types/components";
import { StoreDetailPageHeader } from "@/features/stores/components/store-detail-page-header";

/**
 * ProductAdminDetailContent
 *
 * Main layout for the admin product detail page.
 * Shell: header → timeline → 2-col grid (hero | right column) → variants.
 * Each section fetches independently behind its own Suspense boundary.
 */
export function ProductAdminDetailContent({
  productId,
  subdomain,
  locale,
  productName,
  additionalCrumbs,
  storeId,
  tracksExpiry,
  isOwnerOrAdmin,
}: ProductAdminDetailContentProps) {
  const variantsContent = (
    <Suspense fallback={<ProductAdminVariantsSkeleton />}>
      <ProductAdminVariantsFetcher
        productId={productId}
        subdomain={subdomain}
      />
    </Suspense>
  );

  const batchesContent = tracksExpiry ? (
    <BatchTabContent productId={productId} storeId={storeId} subdomain={subdomain}>
      <Suspense fallback={<BatchListSkeleton />}>
        <BatchProductListFetcher
          productId={productId}
          storeId={storeId}
          subdomain={subdomain}
          isOwnerOrAdmin={isOwnerOrAdmin}
        />
      </Suspense>
    </BatchTabContent>
  ) : undefined;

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
        <div className="grid grid-cols-1 xl:grid-cols-[1.4fr_1.1fr] gap-4 xl:gap-6">
          <Suspense fallback={<ProductAdminInfoSkeleton />}>
            <ProductAdminInfoFetcher
              productId={productId}
              subdomain={subdomain}
            />
          </Suspense>
          <Suspense fallback={<ProductAdminImagesSkeleton />}>
            <ProductAdminImagesFetcher
              productId={productId}
              subdomain={subdomain}
            />
          </Suspense>
        </div>

        <ProductAdminDetailTabs
          productId={productId}
          variantsContent={variantsContent}
          batchesContent={batchesContent}
          tracksExpiry={tracksExpiry}
        />
      </div>
    </>
  );
}
