import { getTranslations } from "next-intl/server";

import { notFoundOrThrow } from "@/features/global/utils/not-found-or-throw";
import { getProductAdminDetailAction } from "@/features/products/actions/get-product-admin-detail.action";
import { ProductStatusTimeline } from "@/features/products/components/admin-detail/product-status-timeline";
import { PRODUCT_DETAIL_MESSAGES } from "@/features/products/constants";
import type { ProductAdminTimelineFetcherProps } from "@/features/products/types/components";
import { deriveProductTimelineItems } from "@/features/products/utils/derive-product-timeline-items";

export async function ProductAdminTimelineFetcher({
  productId,
  subdomain,
  mode = "product",
}: ProductAdminTimelineFetcherProps) {
  const [result, t] = await Promise.all([
    getProductAdminDetailAction(productId, subdomain),
    getTranslations(),
  ]);

  if (result.hasError || !result.payload) notFoundOrThrow(result);

  const product = result.payload;
  const allItems = deriveProductTimelineItems(product);

  const title = mode === "variant"
    ? t(PRODUCT_DETAIL_MESSAGES.VARIANT_ACTIVITY_TITLE)
    : t(PRODUCT_DETAIL_MESSAGES.PRODUCT_ACTIVITY_TITLE);

  return (
    <ProductStatusTimeline
      allItems={allItems}
      productStatus={product.status}
      variantCount={product.variants.length}
      totalStock={product.totalStock}
      title={title}
    />
  );
}
