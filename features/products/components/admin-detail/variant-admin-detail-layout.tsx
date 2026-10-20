import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { DetailPageLayout } from "@/features/global/components/detail-page-layout";
import { Typography } from "@/features/global/components/typography/typography/typography";
import { BatchListSkeleton } from "@/features/product-expiry/components/batch-list-skeleton";
import { BatchProductListFetcher } from "@/features/product-expiry/components/batch-product-list-fetcher";
import { getVariantAdminDetailAction } from "@/features/products/actions/get-variant-admin-detail.action";
import { ProductAdminVariantsFetcher } from "@/features/products/components/admin-detail/product-admin-variants-fetcher";
import { ProductAdminImagesSkeleton } from "@/features/products/components/admin-detail/skeletons/product-admin-images-skeleton";
import { ProductAdminInfoSkeleton } from "@/features/products/components/admin-detail/skeletons/product-admin-info-skeleton";
import { ProductAdminVariantsSkeleton } from "@/features/products/components/admin-detail/skeletons/product-admin-variants-skeleton";
import { VariantDetailActionsFetcher } from "@/features/products/components/admin-detail/variant-detail-actions-fetcher";
import { VariantDetailInfoFetcher } from "@/features/products/components/admin-detail/variant-detail-info-fetcher";
import { VariantHeroFetcher } from "@/features/products/components/admin-detail/variant-hero-fetcher";
import { VARIANT_DETAIL_MESSAGES } from "@/features/products/constants";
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
  isOwnerOrAdmin,
}: VariantAdminDetailLayoutProps) {
  const t = await getTranslations();
  // Already React cache()-wrapped at the data layer — the page and the sibling
  // fetchers below call this same action too, so this doesn't add a DB round trip.
  const variantResult = await getVariantAdminDetailAction(variantId, subdomain);
  const tracksExpiry = !variantResult.hasError && !!variantResult.payload?.product.tracksExpiry;
  const storeId = variantResult.payload?.product.storeId;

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
          <Suspense fallback={<Skeleton className="h-40 w-full rounded-xl" />}>
            <VariantDetailActionsFetcher variantId={variantId} subdomain={subdomain} />
          </Suspense>
        </>
      }
      bottomSection={
        <>
          <Suspense fallback={<ProductAdminVariantsSkeleton />}>
            <ProductAdminVariantsFetcher
              productId={productId}
              subdomain={subdomain}
              excludeVariantId={variantId}
            />
          </Suspense>
          {tracksExpiry && storeId && (
            <div className="flex flex-col gap-3">
              <Typography as="h3" variant="eyebrow" weight="medium">
                {t(VARIANT_DETAIL_MESSAGES.BATCHES_TITLE)}
              </Typography>
              <Suspense fallback={<BatchListSkeleton />}>
                <BatchProductListFetcher
                  productId={productId}
                  variantId={variantId}
                  storeId={storeId}
                  subdomain={subdomain}
                  isOwnerOrAdmin={isOwnerOrAdmin}
                />
              </Suspense>
            </div>
          )}
        </>
      }
    />
  );
}
