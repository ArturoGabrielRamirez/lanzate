import { Package } from "lucide-react";
import { Suspense } from "react";

import { DetailPageLayout } from "@/features/global/components/detail-page-layout";
import { DetailSummaryCardSkeleton } from "@/features/global/components/detail-summary-card";
import { BatchListSkeleton } from "@/features/product-expiry/components/batch-list-skeleton";
import { BatchProductListFetcher } from "@/features/product-expiry/components/batch-product-list-fetcher";
import { BatchTabContent } from "@/features/product-expiry/components/batch-tab-content";
import { ProductAdminDetailTabs } from "@/features/products/components/admin-detail/product-admin-detail-tabs";
import { ProductAdminImagesFetcher } from "@/features/products/components/admin-detail/product-admin-images-fetcher";
import { ProductAdminInfoFetcher } from "@/features/products/components/admin-detail/product-admin-info-fetcher";
import { ProductAdminVariantsFetcher } from "@/features/products/components/admin-detail/product-admin-variants-fetcher";
import { ProductSummaryFetcher } from "@/features/products/components/admin-detail/product-summary-fetcher";
import { ProductAdminImagesSkeleton } from "@/features/products/components/admin-detail/skeletons/product-admin-images-skeleton";
import { ProductAdminInfoSkeleton } from "@/features/products/components/admin-detail/skeletons/product-admin-info-skeleton";
import { ProductAdminVariantsSkeleton } from "@/features/products/components/admin-detail/skeletons/product-admin-variants-skeleton";
import { ProductCreatedCallout } from "@/features/products/components/guides/product-created-callout";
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
  isFirstProduct = false,
  canEdit = false,
  canManageStock = false,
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
        <ProductCreatedCallout
          isFirstProduct={isFirstProduct}
          productId={productId}
          storeId={storeId}
          subdomain={subdomain}
          canEdit={canEdit}
          canManageStock={canManageStock}
        />
        <DetailPageLayout
          topSection={
            <Suspense fallback={<DetailSummaryCardSkeleton />}>
              <ProductSummaryFetcher productId={productId} subdomain={subdomain} />
            </Suspense>
          }
          leftColumn={
            <Suspense fallback={<ProductAdminInfoSkeleton />}>
              <ProductAdminInfoFetcher productId={productId} subdomain={subdomain} />
            </Suspense>
          }
          rightColumn={
            <Suspense fallback={<ProductAdminImagesSkeleton />}>
              <ProductAdminImagesFetcher productId={productId} subdomain={subdomain} />
            </Suspense>
          }
          bottomSection={
            <ProductAdminDetailTabs
              productId={productId}
              subdomain={subdomain}
              variantsContent={variantsContent}
              batchesContent={batchesContent}
              tracksExpiry={tracksExpiry}
            />
          }
        />
      </div>
    </>
  );
}
