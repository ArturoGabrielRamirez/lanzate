
import { notFoundOrThrow } from "@/features/global/utils/not-found-or-throw";
import { getProductAdminDetailAction } from "@/features/products/actions/get-product-admin-detail.action";
import { ProductHeroCard } from "@/features/products/components/admin-detail/product-hero-card";
import { ProductPricingCard } from "@/features/products/components/admin-detail/product-pricing-card";
import { getCanUpdateProductsService } from "@/features/products/services/get-can-update-products.service";
import type { ProductAdminImagesFetcherProps } from "@/features/products/types/components";

export async function ProductAdminImagesFetcher({
  productId,
  subdomain,
}: ProductAdminImagesFetcherProps) {
  const result = await getProductAdminDetailAction(productId, subdomain);

  if (result.hasError || !result.payload) notFoundOrThrow(result);

  const canEdit = await getCanUpdateProductsService(subdomain);

  return (
    <div className="flex flex-col gap-4">
      <ProductHeroCard product={result.payload} imageAspectRatio="video" canEdit={canEdit} />
      <ProductPricingCard product={result.payload} salesStats={null} />
    </div>
  );
}
