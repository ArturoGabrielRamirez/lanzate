import { notFound } from "next/navigation";

import { getProductAdminDetailAction } from "@/features/products/actions/get-product-admin-detail.action";
import { ProductHeroCard } from "@/features/products/components/admin-detail/product-hero-card";
import type { ProductAdminImagesFetcherProps } from "@/features/products/types/components";

/**
 * Async server component — fetches product detail (deduplicated via React.cache)
 * and renders the hero card: image gallery + meta list.
 * Wrapped in a Suspense boundary by the parent with ProductAdminImagesSkeleton.
 */
export async function ProductAdminImagesFetcher({
  productId,
  subdomain,
  mode = "product",
}: ProductAdminImagesFetcherProps) {
  const result = await getProductAdminDetailAction(productId, subdomain);

  if (result.hasError || !result.payload) notFound();

  return <ProductHeroCard product={result.payload} subdomain={subdomain} mode={mode} />;
}
