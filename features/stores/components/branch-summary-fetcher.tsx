import { getTranslations } from "next-intl/server";

import { DetailSummaryCard } from "@/features/global/components/detail-summary-card";
import { getBranchPaymentMethodsData } from "@/features/stores/data/get-branch-payment-methods.data";
import { getBranchStockSummaryService } from "@/features/stores/services/get-branch-stock-summary.service";
import type { BranchSummaryFetcherProps } from "@/features/stores/types/branch-detail.types";
import { buildBranchSummary } from "@/features/stores/utils/build-branch-summary";

/** The summary card at the top of the branch detail. The stock summary is cached for the request. */
export async function BranchSummaryFetcher({ branch, storeName }: BranchSummaryFetcherProps) {
  const [t, stockSummary, paymentMethods] = await Promise.all([
    getTranslations("store.branches"),
    getBranchStockSummaryService(branch.id),
    getBranchPaymentMethodsData(branch.id),
  ]);

  return (
    <DetailSummaryCard
      {...buildBranchSummary(
        { branch, storeName, stockSummary, paymentMethodCount: paymentMethods.length },
        (key, values) => t(key as Parameters<typeof t>[0], values),
      )}
    />
  );
}
