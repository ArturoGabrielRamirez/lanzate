import { Archive } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { DetailPageLayout } from "@/features/global/components/detail-page-layout";
import { Item } from "@/features/global/components/item/item";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";
import { BranchActivityLogFetcher } from "@/features/stores/components/branch-activity-log-fetcher";
import { BranchDetailActionsCard } from "@/features/stores/components/branch-detail-actions-card";
import { BranchDetailInfoFetcher } from "@/features/stores/components/branch-detail-info-fetcher";
import { BranchEmployeesPlaceholderCard } from "@/features/stores/components/branch-employees-placeholder-card";
import { BranchHeroCard } from "@/features/stores/components/branch-hero-card";
import type { BranchDetailContentProps } from "@/features/stores/types/branch-detail.types";

export async function BranchDetailContent({
  branch,
  storeId,
  subdomain,
}: BranchDetailContentProps) {
  const isArchived = branch.deletedAt !== null;
  const t = await getTranslations("store.branches.detail");

  return (
    <DetailPageLayout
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
          <Suspense fallback={<Skeleton className="h-56 w-full rounded-xl" />}>
            <BranchHeroCard branchName={branch.name} address={branch.address} />
          </Suspense>
          <Suspense fallback={<Skeleton className="h-56 w-full rounded-xl" />}>
            <BranchEmployeesPlaceholderCard />
          </Suspense>
          {!isArchived && (
            <Suspense fallback={<Skeleton className="h-40 w-full rounded-xl" />}>
              <BranchDetailActionsCard branch={branch} subdomain={subdomain} />
            </Suspense>
          )}
        </>
      }
      bottomSection={
        <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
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
