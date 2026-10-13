import { getTranslations } from "next-intl/server";

import { getProductAdminInfoAction } from "@/features/products/actions/get-product-admin-info.action";
import { ProductAdminDetailContent } from "@/features/products/components/admin-detail/product-admin-detail-content";
import type { ProductAdminDetailPageFetcherProps } from "@/features/products/types/components";

/**
 * ProductAdminDetailPageFetcher
 *
 * Async server component — fetches the product name, then delegates rendering
 * to ProductAdminDetailContent. Intended to be wrapped in a Suspense boundary.
 */
export async function ProductAdminDetailPageFetcher({
  productId,
  subdomain,
  locale,
  isOwnerOrAdmin,
}: ProductAdminDetailPageFetcherProps) {
  const tStore = await getTranslations("store.storePageHeader");

  const productInfoResult = await getProductAdminInfoAction(
    productId,
    subdomain,
  );
  const productName = productInfoResult.payload?.name ?? tStore("productDetail");
  const storeId = productInfoResult.payload?.storeId ?? '';
  const tracksExpiry = productInfoResult.payload?.tracksExpiry ?? false;

  const storeBase = `/${locale}/stores/${subdomain}`;

  return (
    <ProductAdminDetailContent
      productId={productId}
      subdomain={subdomain}
      locale={locale}
      productName={productName}
      additionalCrumbs={[
        { label: tStore("products"), href: `${storeBase}/products` },
        { label: tStore("productDetail") },
      ]}
      storeId={storeId}
      tracksExpiry={tracksExpiry}
      isOwnerOrAdmin={isOwnerOrAdmin}
    />
  );
}
