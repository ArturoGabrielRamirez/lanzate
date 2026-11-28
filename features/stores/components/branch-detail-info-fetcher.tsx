import { BranchDetailsCard } from "@/features/stores/components/branch-details-card";
import type { BranchDetailInfoFetcherProps } from "@/features/stores/types/branch-detail.types";

/**
 * The branch details card. The "Branch's activity" timeline (`BranchTodayActivityFetcher`, passed
 * as the card's `subheaderSlot`) is hidden for now: the component and its data stay in place, so
 * showing it again is passing the slot back.
 */
export async function BranchDetailInfoFetcher({ branch, storeId, subdomain }: BranchDetailInfoFetcherProps) {
  return <BranchDetailsCard branch={branch} storeId={storeId} subdomain={subdomain} />;
}
