import { getTranslations } from "next-intl/server";

import { DetailSummaryCard } from "@/features/global/components/detail-summary-card";
import { notFoundOrThrow } from "@/features/global/utils/not-found-or-throw";
import { getVariantAdminDetailAction } from "@/features/products/actions/get-variant-admin-detail.action";
import type { VariantSummaryFetcherProps } from "@/features/products/types/components";
import { buildVariantSummary } from "@/features/products/utils/build-variant-summary";

/** The summary card at the top of the variant detail (the variant comes from the cached action). */
export async function VariantSummaryFetcher({ variantId, subdomain }: VariantSummaryFetcherProps) {
  const [t, result] = await Promise.all([getTranslations(), getVariantAdminDetailAction(variantId, subdomain)]);

  if (result.hasError || !result.payload) notFoundOrThrow(result);

  return (
    <DetailSummaryCard
      {...buildVariantSummary(result.payload, (key, values) => t(key as Parameters<typeof t>[0], values))}
    />
  );
}
