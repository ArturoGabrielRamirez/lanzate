import { getTranslations } from "next-intl/server";

import { DetailSummaryCard } from "@/features/global/components/detail-summary-card";
import { notFoundOrThrow } from "@/features/global/utils/not-found-or-throw";
import { getProductAdminDetailAction } from "@/features/products/actions/get-product-admin-detail.action";
import type { ProductAdminInfoFetcherProps } from "@/features/products/types/components";
import { buildProductSummary } from "@/features/products/utils/build-product-summary";

/** The summary card at the top of the product detail (the product comes from the cached action). */
export async function ProductSummaryFetcher({ productId, subdomain }: ProductAdminInfoFetcherProps) {
  const [t, result] = await Promise.all([getTranslations(), getProductAdminDetailAction(productId, subdomain)]);

  if (result.hasError || !result.payload) notFoundOrThrow(result);

  return (
    <DetailSummaryCard
      {...buildProductSummary(result.payload, (key, values) => t(key as Parameters<typeof t>[0], values))}
    />
  );
}
