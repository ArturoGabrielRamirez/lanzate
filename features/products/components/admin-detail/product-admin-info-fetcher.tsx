import { notFound } from "next/navigation";

import { getProductAdminDetailAction } from "@/features/products/actions/get-product-admin-detail.action";
import { getProductSalesStatsAction } from "@/features/products/actions/get-product-sales-stats.action";
import { ProductIdentityCard } from "@/features/products/components/admin-detail/product-identity-card";
import { ProductInventoryCard } from "@/features/products/components/admin-detail/product-inventory-card";
import { ProductPricingCard } from "@/features/products/components/admin-detail/product-pricing-card";
import type { ProductAdminInfoFetcherProps } from "@/features/products/types/components";

/**
 * Async server component — fetches full product detail and renders the right-column cards:
 * identity → inventory + pricing (sub-grid) → configuration.
 * Wrapped in a Suspense boundary by the parent with ProductAdminInfoSkeleton.
 */
export async function ProductAdminInfoFetcher({
  productId,
  subdomain,
}: ProductAdminInfoFetcherProps) {
  const [result, salesResult] = await Promise.all([
    getProductAdminDetailAction(productId, subdomain),
    getProductSalesStatsAction(productId, subdomain),
  ]);

  if (result.hasError || !result.payload) notFound();

  const product = result.payload;
  const salesStats = salesResult.payload ?? null;

  return (
    <div className="flex flex-col gap-4">
      <ProductIdentityCard
        product={product}
        productId={productId}
        subdomain={subdomain}
      />

      <div className="grid grid-cols-2 gap-4 grow">
        <ProductInventoryCard product={product} />
        <ProductPricingCard product={product} salesStats={salesStats} />
      </div>
    </div>
  );
}
