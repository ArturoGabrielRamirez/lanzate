import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Text } from "@/features/global/components/typography/text/text";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";
import { BranchDetailsCard } from "@/features/stores/components/branch-details-card";
import { BranchTodayActivityFetcher } from "@/features/stores/components/branch-today-activity-fetcher";
import type { BranchDetailInfoFetcherProps } from "@/features/stores/types/branch-detail.types";

export async function BranchDetailInfoFetcher({ branch, storeId, subdomain }: BranchDetailInfoFetcherProps) {
  const isArchived = branch.deletedAt !== null;
  const t = await getTranslations("store.branches.detail");

  return (
    <BranchDetailsCard
      branch={branch}
      storeId={storeId}
      subdomain={subdomain}
      subheaderSlot={
        isArchived ? (
          <Text size="caption" className="mx-3 mb-3">
            {t("todayActivityArchivedPlaceholder")}
          </Text>
        ) : (
          <Suspense fallback={<Skeleton className="mx-3 mb-3 h-10 rounded-lg" />}>
            <BranchTodayActivityFetcher
              branchId={branch.id}
              storeId={storeId}
              subdomain={subdomain}
              openingHours={branch.openingHours}
            />
          </Suspense>
        )
      }
    />
  );
}
