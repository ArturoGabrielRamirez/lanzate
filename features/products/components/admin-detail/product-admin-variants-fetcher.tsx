import { notFound } from "next/navigation";

import { requireAuth } from "@/features/auth/utils";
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

  if (result.hasError || !result.payload) notFound();

  const accessContext = await getStoreAccessContextData(subdomain.toLowerCase(), dbUser.id);
  const canDelete = accessContext?.isOwner || accessContext?.permissions?.can_update_products === true;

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
    />
  );
}
