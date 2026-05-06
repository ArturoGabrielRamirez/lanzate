import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ContainerInner } from "@/features/global/components/container";
import { getProductAdminInfoAction } from "@/features/products/actions/get-product-admin-info.action";
import { ProductAdminDetailPageFetcher } from "@/features/products/components/admin-detail/product-admin-detail-page-fetcher";
import { PRODUCT_METADATA_MESSAGES } from "@/features/products/constants";
import type { ProductAdminDetailPageProps } from "@/features/products/types/components";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";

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

  return (
    <ContainerInner className="grow">
      <Suspense fallback={<Skeleton className="h-10 w-64 rounded-xl" />}>
        <ProductAdminDetailPageFetcher
          productId={productId}
          subdomain={subdomain}
          locale={locale}
        />
      </Suspense>
    </ContainerInner>
  );
}
