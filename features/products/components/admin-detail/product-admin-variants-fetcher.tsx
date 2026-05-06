import { notFound } from "next/navigation";

import { getProductAdminVariantsAction } from "@/features/products/actions/get-product-admin-variants.action";
import { ProductVariantsSection } from "@/features/products/components/admin-detail/product-variants-section";
import type { ProductAdminVariantsFetcherProps } from "@/features/products/types/components";

/**
 * Async server component — fetches product variants and renders the variants section
 * with search header. Wrapped in a Suspense boundary with ProductAdminVariantsSkeleton.
 */
export async function ProductAdminVariantsFetcher({
  productId,
  subdomain,
  excludeVariantId,
}: ProductAdminVariantsFetcherProps) {
  const result = await getProductAdminVariantsAction(productId, subdomain);

  if (result.hasError || !result.payload) notFound();

  const variants = excludeVariantId
    ? result.payload.variants.filter((v) => v.id !== excludeVariantId)
    : result.payload.variants;

  return (
    <ProductVariantsSection
      variants={variants}
      storeId={result.payload.storeId}
      productId={productId}
      subdomain={subdomain}
    />
  );
}
