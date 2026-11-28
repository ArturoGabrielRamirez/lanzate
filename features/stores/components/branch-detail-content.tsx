import { Archive } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { DetailPageLayout } from "@/features/global/components/detail-page-layout";
import { DetailSummaryCardSkeleton } from "@/features/global/components/detail-summary-card";
import { DetailRowsSkeleton } from "@/features/global/components/details-card/detail-rows-skeleton";
import { DetailSideCardSkeleton } from "@/features/global/components/details-card/detail-side-card-skeleton";
import { Item } from "@/features/global/components/item/item";
import { BranchActivityLogFetcher } from "@/features/stores/components/branch-activity-log-fetcher";
import { BranchCashCard } from "@/features/stores/components/branch-cash-card";
import { BranchDetailActionsCard } from "@/features/stores/components/branch-detail-actions-card";
import { BranchDetailInfoFetcher } from "@/features/stores/components/branch-detail-info-fetcher";
import { BranchHeroCard } from "@/features/stores/components/branch-hero-card";
import { BranchSummaryFetcher } from "@/features/stores/components/branch-summary-fetcher";
import {
  BRANCH_ACTIONS_SKELETON_CLASSNAME,
  BRANCH_ACTIVITY_SKELETON_ROWS,
  BRANCH_CASH_SKELETON_CLASSNAME,
  BRANCH_HERO_SKELETON_CLASSNAME,
} from "@/features/stores/constants";
import type { BranchDetailContentProps } from "@/features/stores/types/branch-detail.types";

export async function BranchDetailContent({
  branch,
  storeId,
  canSeeCashShifts,
  storeName,
  subdomain,
}: BranchDetailContentProps) {
  const isArchived = branch.deletedAt !== null;
  const t = await getTranslations("store.branches.detail");

  return (
    <DetailPageLayout
      topSection={
        <Suspense fallback={<DetailSummaryCardSkeleton />}>
          <BranchSummaryFetcher branch={branch} storeName={storeName} />
        </Suspense>
      }
      leftColumn={
        <>
          {isArchived && (
            <Item
              variant="warning"
              rounded="md"
              padding="sm"
              icon={<Archive />}
              iconVariant="warning"
              description={t("archivedBanner")}
              className="mb-4"
            />
          )}
          <BranchDetailInfoFetcher branch={branch} storeId={storeId} subdomain={subdomain} />
        </>
      }
      rightColumn={
        <>
          <Suspense fallback={<DetailSideCardSkeleton className={BRANCH_HERO_SKELETON_CLASSNAME} />}>
            <BranchHeroCard branchName={branch.name} address={branch.address} />
          </Suspense>
          <Suspense fallback={<DetailSideCardSkeleton className={BRANCH_CASH_SKELETON_CLASSNAME} />}>
            <BranchCashCard branchId={branch.id} storeId={storeId} subdomain={subdomain} canSeeShifts={canSeeCashShifts} />
          </Suspense>
          {!isArchived && (
            <Suspense fallback={<DetailSideCardSkeleton className={BRANCH_ACTIONS_SKELETON_CLASSNAME} />}>
              <BranchDetailActionsCard branch={branch} subdomain={subdomain} />
            </Suspense>
          )}
        </>
      }
      bottomSection={
        <Suspense fallback={<DetailRowsSkeleton rows={BRANCH_ACTIVITY_SKELETON_ROWS} />}>
          <BranchActivityLogFetcher
            branchId={branch.id}
            storeId={storeId}
            subdomain={subdomain}
          />
        </Suspense>
      }
    />
  );
}
