import { Suspense } from "react";

import { Skeleton } from "@/features/shadcn/components/ui/skeleton";
import { BranchActivityLogFetcher } from "@/features/stores/components/branch-activity-log-fetcher";
import { BranchDatashetCard } from "@/features/stores/components/branch-datasheet-card";
import { BranchEmployeesPlaceholderCard } from "@/features/stores/components/branch-employees-placeholder-card";
import { BranchLocationCard } from "@/features/stores/components/branch-location-card";
import { BranchPaymentMethodsSection } from "@/features/stores/components/branch-payment-methods-section";
import { BranchTodayActivityFetcher } from "@/features/stores/components/branch-today-activity-fetcher";
import { BranchOpeningHoursCard } from "@/features/stores/components/branch-opening-hours-card";
import type { BranchDetailContentProps } from "@/features/stores/types/branch-detail.types";

export function BranchDetailContent({
  branch,
  storeId,
  subdomain,
}: BranchDetailContentProps) {
  return (
    <div className="flex flex-col gap-5">
      <Suspense fallback={<Skeleton className="h-20 w-full rounded-xl" />}>
        <BranchTodayActivityFetcher
          branchId={branch.id}
          storeId={storeId}
          subdomain={subdomain}
          openingHours={branch.openingHours}
        />
      </Suspense>

      <div className="grid grid-cols-1 xl:grid-cols-[1.1fr_1.4fr] gap-4 xl:gap-6">
        <BranchLocationCard branch={branch} subdomain={subdomain} />

        <div className="flex flex-col gap-4 xl:gap-6 min-w-0">
          <BranchDatashetCard branch={branch} subdomain={subdomain} />

          <div className="flex flex-col gap-5">
            <Suspense
              fallback={<Skeleton className="h-56 w-full rounded-xl" />}
            >
              <BranchOpeningHoursCard openingHours={branch.openingHours} />
            </Suspense>
            <Suspense
              fallback={<Skeleton className="h-56 w-full rounded-xl" />}
            >
              <BranchEmployeesPlaceholderCard />
            </Suspense>
          </div>

          <Suspense fallback={<Skeleton className="h-36 w-full rounded-xl" />}>
            <BranchPaymentMethodsSection
              branchId={branch.id}
              storeId={storeId}
            />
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
