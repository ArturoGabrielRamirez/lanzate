import { Suspense } from "react";

import { BranchDetailsCard } from "@/features/stores/components/branch-details-card";
import { BranchTodayActivityFetcher } from "@/features/stores/components/branch-today-activity-fetcher";
import type { BranchDetailInfoFetcherProps } from "@/features/stores/types/branch-detail.types";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";

export function BranchDetailInfoFetcher({ branch, storeId, subdomain }: BranchDetailInfoFetcherProps) {
  return (
    <BranchDetailsCard
      branch={branch}
      storeId={storeId}
      subdomain={subdomain}
      subheaderSlot={
        <Suspense fallback={<Skeleton className="mx-3 mb-3 h-10 rounded-lg" />}>
          <BranchTodayActivityFetcher
            branchId={branch.id}
            storeId={storeId}
            subdomain={subdomain}
            openingHours={branch.openingHours}
          />
        </Suspense>
      }
    />
  );
}
