import { Suspense } from "react";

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
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 xl:grid-cols-[1.4fr_1.1fr] gap-4 xl:gap-6">
        <BranchDetailInfoFetcher branch={branch} storeId={storeId} subdomain={subdomain} />

        <div className="flex flex-col gap-4 xl:gap-6 min-w-0">
          <Suspense fallback={<Skeleton className="h-56 w-full rounded-xl" />}>
            <BranchHeroCard branchName={branch.name} address={branch.address} />
          </Suspense>
          <Suspense fallback={<Skeleton className="h-56 w-full rounded-xl" />}>
            <BranchEmployeesPlaceholderCard />
          </Suspense>
          <Suspense fallback={<Skeleton className="h-40 w-full rounded-xl" />}>
            <BranchDetailActionsCard branch={branch} subdomain={subdomain} />
          </Suspense>
        </div>
      </div>

      <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
        <BranchActivityLogFetcher
          branchId={branch.id}
          storeId={storeId}
          subdomain={subdomain}
        />
      </Suspense>
    </div>
  );
}
