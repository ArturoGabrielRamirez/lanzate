import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { requireAuth } from "@/features/auth/utils";
import { ContainerInner } from "@/features/global/components/container";
import { ExpiryPermissionsProvider } from "@/features/product-expiry/components/expiry-permissions-provider";
import { getExpiryPermissions } from "@/features/product-expiry/utils/get-expiry-permissions";
import { getProductAdminInfoAction } from "@/features/products/actions/get-product-admin-info.action";
import { ProductAdminDetailPageFetcher } from "@/features/products/components/admin-detail/product-admin-detail-page-fetcher";
import { ProductAdminDetailSkeleton } from "@/features/products/components/admin-detail/skeletons/product-admin-detail-skeleton";
import { PRODUCT_METADATA_MESSAGES } from "@/features/products/constants";
import type { ProductAdminDetailPageProps } from "@/features/products/types/components";
import { getStoreAccessContextData } from "@/features/stores/data/get-store-access-context.data";

import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: ProductAdminDetailPageProps): Promise<Metadata> {
  const { productId, subdomain } = await params;
  const t = await getTranslations();

  const result = await getProductAdminInfoAction(productId, subdomain);
  return {
    title:
      result.payload?.name ??
      t(PRODUCT_METADATA_MESSAGES.PRODUCT_TITLE_FALLBACK),
  };
}

export default async function ProductAdminDetailPage({
  params,
}: ProductAdminDetailPageProps) {
  const { subdomain, productId, locale } = await params;

  const { dbUser } = await requireAuth();
  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
  const isOwnerOrAdmin = accessContext
    ? accessContext.isOwner || accessContext.permissions.can_approve_batch_adjustments
    : false;

  return (
    <ContainerInner className="grow">
      <ExpiryPermissionsProvider {...getExpiryPermissions(accessContext)} currentUserId={dbUser.id}>
        <Suspense fallback={<ProductAdminDetailSkeleton />}>
          <ProductAdminDetailPageFetcher
            productId={productId}
            subdomain={subdomain}
            locale={locale}
            isOwnerOrAdmin={isOwnerOrAdmin}
          />
        </Suspense>
      </ExpiryPermissionsProvider>
    </ContainerInner>
  );
}
