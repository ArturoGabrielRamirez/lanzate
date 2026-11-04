
import { notFoundOrThrow } from "@/features/global/utils/not-found-or-throw";
import { getProductAdminDetailAction } from "@/features/products/actions/get-product-admin-detail.action";
import { ProductHeroCard } from "@/features/products/components/admin-detail/product-hero-card";
import type { VariantHeroFetcherProps } from "@/features/products/types/components";

export async function VariantHeroFetcher({ productId, subdomain }: VariantHeroFetcherProps) {
  const result = await getProductAdminDetailAction(productId, subdomain);

  if (result.hasError || !result.payload) notFoundOrThrow(result);

  return <ProductHeroCard product={result.payload} imageAspectRatio="video" />;
}
