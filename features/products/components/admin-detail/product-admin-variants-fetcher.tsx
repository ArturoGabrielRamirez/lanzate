
import { requireAuth } from "@/features/auth/utils";
import { notFoundOrThrow } from "@/features/global/utils/not-found-or-throw";
import { getProductAdminVariantsAction } from "@/features/products/actions/get-product-admin-variants.action";
import { ProductVariantsSection } from "@/features/products/components/admin-detail/product-variants-section";
import type { ProductAdminVariantsFetcherProps } from "@/features/products/types/components";
import { getStoreAccessContextData } from "@/features/stores/data";

/**
 * Async server component — fetches product variants and renders the variants section
 * with search header. Wrapped in a Suspense boundary with ProductAdminVariantsSkeleton.
 */
export async function ProductAdminVariantsFetcher({
  productId,
  subdomain,
  excludeVariantId,
}: ProductAdminVariantsFetcherProps) {
  const [result, { dbUser }] = await Promise.all([
    getProductAdminVariantsAction(productId, subdomain),
    requireAuth(),
  ]);

  if (result.hasError || !result.payload) notFoundOrThrow(result);

  const accessContext = await getStoreAccessContextData(subdomain.toLowerCase(), dbUser.id);
  const canDelete = accessContext?.isOwner || accessContext?.permissions?.can_update_products === true;
  // The same permission that lets a variant be deleted lets its price be changed
  const canEdit = canDelete;
  const canManageStock = accessContext?.isOwner || accessContext?.permissions?.can_manage_stock === true;

  const variants = excludeVariantId
    ? result.payload.variants.filter((v) => v.id !== excludeVariantId)
    : result.payload.variants;

  return (
    <ProductVariantsSection
      variants={variants}
      storeId={result.payload.storeId}
      productId={productId}
      subdomain={subdomain}
      canDelete={canDelete}
      canEdit={canEdit}
      canManageStock={canManageStock}
    />
  );
}
