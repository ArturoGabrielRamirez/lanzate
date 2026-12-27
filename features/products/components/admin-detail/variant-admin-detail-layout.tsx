import { CalendarClock } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { DetailPageLayout } from "@/features/global/components/detail-page-layout";
import { DetailSummaryCardSkeleton } from "@/features/global/components/detail-summary-card";
import { DetailSideCardSkeleton } from "@/features/global/components/details-card/detail-side-card-skeleton";
import { DetailsCardSkeleton } from "@/features/global/components/details-card/details-card-skeleton";
import { Title } from "@/features/global/components/typography/title/title";
import { BatchListSkeleton } from "@/features/product-expiry/components/batch-list-skeleton";
import { BatchProductListFetcher } from "@/features/product-expiry/components/batch-product-list-fetcher";
import { getVariantAdminDetailAction } from "@/features/products/actions/get-variant-admin-detail.action";
import { ProductAdminVariantsFetcher } from "@/features/products/components/admin-detail/product-admin-variants-fetcher";
import { ProductAdminVariantsSkeleton } from "@/features/products/components/admin-detail/skeletons/product-admin-variants-skeleton";
import { VariantDetailActionsFetcher } from "@/features/products/components/admin-detail/variant-detail-actions-fetcher";
import { VariantDetailInfoFetcher } from "@/features/products/components/admin-detail/variant-detail-info-fetcher";
import { VariantHeroFetcher } from "@/features/products/components/admin-detail/variant-hero-fetcher";
import { VariantSummaryFetcher } from "@/features/products/components/admin-detail/variant-summary-fetcher";
import {
  VARIANT_ACTIONS_SKELETON_CLASSNAME,
  VARIANT_DETAIL_MESSAGES,
  VARIANT_DETAIL_SKELETON_SECTIONS,
  VARIANT_IMAGES_SKELETON_CLASSNAME,
} from "@/features/products/constants";
import type { VariantAdminDetailLayoutProps } from "@/features/products/types/components";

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
      topSection={
        <Suspense fallback={<DetailSummaryCardSkeleton />}>
          <VariantSummaryFetcher variantId={variantId} subdomain={subdomain} />
        </Suspense>
      }
      leftColumn={
        <Suspense fallback={<DetailsCardSkeleton tiles={3} sections={VARIANT_DETAIL_SKELETON_SECTIONS} subheader={false} />}>
          <VariantDetailInfoFetcher variantId={variantId} productId={productId} subdomain={subdomain} />
        </Suspense>
      }
      rightColumn={
        <>
          <Suspense fallback={<DetailSideCardSkeleton className={VARIANT_IMAGES_SKELETON_CLASSNAME} />}>
            <VariantHeroFetcher productId={productId} subdomain={subdomain} />
          </Suspense>
          <Suspense fallback={<DetailSideCardSkeleton className={VARIANT_ACTIONS_SKELETON_CLASSNAME} />}>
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
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <CalendarClock aria-hidden="true" className="size-4 text-muted-foreground" />
                <Title as="h3" size="sm">{t(VARIANT_DETAIL_MESSAGES.BATCHES_TITLE)}</Title>
              </div>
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
