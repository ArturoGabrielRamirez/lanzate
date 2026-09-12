import { Suspense } from "react";

import { DetailPageLayout } from "@/features/global/components/detail-page-layout";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";
import { BranchActivityLogFetcher } from "@/features/stores/components/branch-activity-log-fetcher";
import { BranchDetailActionsCard } from "@/features/stores/components/branch-detail-actions-card";
import { BranchDetailInfoFetcher } from "@/features/stores/components/branch-detail-info-fetcher";
import { BranchEmployeesPlaceholderCard } from "@/features/stores/components/branch-employees-placeholder-card";
import { BranchHeroCard } from "@/features/stores/components/branch-hero-card";
import type { BranchDetailContentProps } from "@/features/stores/types/branch-detail.types";

export function BranchDetailContent({
  branch,
  storeId,
  subdomain,
}: BranchDetailContentProps) {
  return (
    <DetailPageLayout
      leftColumn={<BranchDetailInfoFetcher branch={branch} storeId={storeId} subdomain={subdomain} />}
      rightColumn={
        <>
          <Suspense fallback={<Skeleton className="h-56 w-full rounded-xl" />}>
            <BranchHeroCard branchName={branch.name} address={branch.address} />
          </Suspense>
          <Suspense fallback={<Skeleton className="h-56 w-full rounded-xl" />}>
            <BranchEmployeesPlaceholderCard />
          </Suspense>
          <Suspense fallback={<Skeleton className="h-40 w-full rounded-xl" />}>
            <BranchDetailActionsCard branch={branch} subdomain={subdomain} />
          </Suspense>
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
