
import { requireAuth } from "@/features/auth/utils";
import { notFoundOrThrow } from "@/features/global/utils/not-found-or-throw";
import { getVariantAdminDetailAction } from "@/features/products/actions/get-variant-admin-detail.action";
import { VariantDetailActionsCard } from "@/features/products/components/admin-detail/variant-detail-actions-card";
import type { VariantDetailActionsFetcherProps } from "@/features/products/types/components";
import { getStoreAccessContextData } from "@/features/stores/data";

export async function VariantDetailActionsFetcher({ variantId, subdomain }: VariantDetailActionsFetcherProps) {
  const [result, { dbUser }] = await Promise.all([
    getVariantAdminDetailAction(variantId, subdomain),
    requireAuth(),
  ]);

  if (result.hasError || !result.payload) notFoundOrThrow(result);

  const accessContext = await getStoreAccessContextData(subdomain.toLowerCase(), dbUser.id);
  const canDelete = accessContext?.isOwner || accessContext?.permissions?.can_update_products === true;
  const canEdit = accessContext?.isOwner || accessContext?.permissions?.can_update_products === true;
  // Gates the "Transferir stock" trigger — same criterion the server action
  // already enforces via requireStoreAccessForAction(storeId, userId, 'can_manage_stock').
  // See docs/inventory-branch-transfer.md hallazgo 2.
  const canManageStock = accessContext?.isOwner || accessContext?.permissions?.can_manage_stock === true;

  return (
    <VariantDetailActionsCard
      variant={result.payload}
      subdomain={subdomain}
      canDelete={canDelete}
      canEdit={canEdit}
      canManageStock={canManageStock}
    />
  );
}
