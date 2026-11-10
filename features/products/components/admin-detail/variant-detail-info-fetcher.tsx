import { Suspense } from "react";

import { notFoundOrThrow } from "@/features/global/utils/not-found-or-throw";
import { getVariantAdminDetailAction } from "@/features/products/actions/get-variant-admin-detail.action";
import { ProductAdminTimelineFetcher } from "@/features/products/components/admin-detail/product-admin-timeline-fetcher";
import { VariantDetailsCard } from "@/features/products/components/admin-detail/variant-details-card";
import { getCanManageStockService } from "@/features/products/services/get-can-manage-stock.service";
import type { VariantDetailInfoFetcherProps } from "@/features/products/types/components";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";

export async function VariantDetailInfoFetcher({
  variantId,
  productId,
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
      subheaderSlot={
        <Suspense fallback={<Skeleton className="mx-3 mb-3 h-10 rounded-lg" />}>
          <ProductAdminTimelineFetcher productId={productId} subdomain={subdomain} mode="variant" />
        </Suspense>
      }
    />
  );
}
