import { Suspense } from "react";

import { Skeleton } from "@/features/shadcn/components/ui/skeleton";
import { BranchActivityLogFetcher } from "@/features/stores/components/branch-activity-log-fetcher";
import { BranchEmployeesPlaceholderCard } from "@/features/stores/components/branch-employees-placeholder-card";
import { BranchInventoryKpisCard } from "@/features/stores/components/branch-inventory-kpis-card";
import { BranchLocationCard } from "@/features/stores/components/branch-location-card";
import { BranchPaymentMethodsSection } from "@/features/stores/components/branch-payment-methods-section";
import { BranchTodayActivityFetcher } from "@/features/stores/components/branch-today-activity-fetcher";
import { BranchTopProductsCard } from "@/features/stores/components/branch-top-products-card";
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

      <div className="grid grid-cols-1 xl:grid-cols-[1.1fr_1.4fr] gap-4 xl:gap-6 items-start">
        <BranchLocationCard branch={branch} subdomain={subdomain} />

        <div className="flex flex-col gap-4 xl:gap-6 min-w-0">
          <Suspense fallback={<Skeleton className="h-40 w-full rounded-xl" />}>
            <BranchInventoryKpisCard
              branchId={branch.id}
              subdomain={subdomain}
            />
          </Suspense>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Suspense
              fallback={<Skeleton className="h-56 w-full rounded-xl" />}
            >
              <BranchTopProductsCard
                branchId={branch.id}
                subdomain={subdomain}
                limit={5}
              />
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
