import { getTranslations } from "next-intl/server";

import type { BreadcrumbEntry } from "@/features/global/types/page-header.types";
import { getProductAdminInfoAction } from "@/features/products/actions/get-product-admin-info.action";
import { ProductAdminDetailContent } from "@/features/products/components/admin-detail/product-admin-detail-content";
import type { ProductAdminDetailPageFetcherProps } from "@/features/products/types/components";

/**
 * ProductAdminDetailPageFetcher
 *
 * Async server component — fetches the product name and constructs breadcrumbs,
 * then delegates rendering to ProductAdminDetailContent.
 * Intended to be wrapped in a Suspense boundary by the page.
 */
export async function ProductAdminDetailPageFetcher({
  productId,
  subdomain,
  locale,
}: ProductAdminDetailPageFetcherProps) {
  const t = await getTranslations("layout.bottomNav");
  const tStore = await getTranslations("store.storePageHeader");

  const productInfoResult = await getProductAdminInfoAction(
    productId,
    subdomain,
  );
  const productName = productInfoResult.payload?.name ?? t("products");

  const storeBase = `/${locale}/stores/${subdomain}`;
  const breadcrumbs: BreadcrumbEntry[] = [
    { label: t("stores"), href: `/${locale}/stores` },
    { label: subdomain, href: storeBase },
    { label: tStore("products"), href: `${storeBase}/products` },
    { label: tStore("productDetail") },
  ];

  return (
    <ProductAdminDetailContent
      productId={productId}
      subdomain={subdomain}
      productName={productName}
      breadcrumbs={breadcrumbs}
    />
  );
}
