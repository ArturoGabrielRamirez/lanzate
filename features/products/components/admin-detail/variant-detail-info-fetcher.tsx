import { notFoundOrThrow } from "@/features/global/utils/not-found-or-throw";
import { getVariantAdminDetailAction } from "@/features/products/actions/get-variant-admin-detail.action";
import { VariantDetailsCard } from "@/features/products/components/admin-detail/variant-details-card";
import { getCanManageStockService } from "@/features/products/services/get-can-manage-stock.service";
import type { VariantDetailInfoFetcherProps } from "@/features/products/types/components";

/**
 * The variant details card. The variant's activity timeline (`ProductAdminTimelineFetcher` in
 * `variant` mode, passed as the card's `subheaderSlot`) is hidden for now: the component stays in
 * place, so showing it again is passing the slot back.
 */
export async function VariantDetailInfoFetcher({
  variantId,
  subdomain,
}: VariantDetailInfoFetcherProps) {
  const [result, canManageStock] = await Promise.all([
    getVariantAdminDetailAction(variantId, subdomain),
    getCanManageStockService(subdomain),
  ]);

  if (result.hasError || !result.payload) notFoundOrThrow(result);

  return (
    <VariantDetailsCard
      variant={result.payload}
      subdomain={subdomain}
      canManageStock={canManageStock}
    />
  );
}
