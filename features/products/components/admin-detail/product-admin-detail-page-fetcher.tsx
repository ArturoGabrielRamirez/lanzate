import { getTranslations } from "next-intl/server";

import { getProductAdminInfoAction } from "@/features/products/actions/get-product-admin-info.action";
import { ProductAdminDetailContent } from "@/features/products/components/admin-detail/product-admin-detail-content";
import { getCanManageStockService } from "@/features/products/services/get-can-manage-stock.service";
import { getCanUpdateProductsService } from "@/features/products/services/get-can-update-products.service";
import type { ProductAdminDetailPageFetcherProps } from "@/features/products/types/components";
import { countStoreProductsData } from "@/features/stores/data";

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

  // The notice about product vs variant is only for the store's only product
  const isFirstProduct = storeId ? (await countStoreProductsData(storeId)) === 1 : false;
  // The notice leads to the variants step of the edit form: only asked (and shown) for who can edit
  const [canEdit, canManageStock] = isFirstProduct
    ? await Promise.all([getCanUpdateProductsService(subdomain), getCanManageStockService(subdomain)])
    : [false, false];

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
      isFirstProduct={isFirstProduct}
      canEdit={canEdit}
      canManageStock={canManageStock}
    />
  );
}
