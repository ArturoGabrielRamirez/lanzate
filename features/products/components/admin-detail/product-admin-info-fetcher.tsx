import { Suspense } from "react";

import { requireAuth } from "@/features/auth/utils";
import { notFoundOrThrow } from "@/features/global/utils/not-found-or-throw";
import { getProductAdminDetailAction } from "@/features/products/actions/get-product-admin-detail.action";
import { ProductAdminTimelineFetcher } from "@/features/products/components/admin-detail/product-admin-timeline-fetcher";
import { ProductDetailsCard } from "@/features/products/components/admin-detail/product-details-card";
import { getCanUpdateProductsService } from "@/features/products/services/get-can-update-products.service";
import type { ProductAdminInfoFetcherProps } from "@/features/products/types/components";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";
import { getStoreAccessContextData } from "@/features/stores/data";

export async function ProductAdminInfoFetcher({
  productId,
  subdomain,
}: ProductAdminInfoFetcherProps) {
  const [result, { dbUser }] = await Promise.all([
    getProductAdminDetailAction(productId, subdomain),
    requireAuth(),
  ]);

  if (result.hasError || !result.payload) notFoundOrThrow(result);

  const product = result.payload;
  const accessContext = await getStoreAccessContextData(subdomain.toLowerCase(), dbUser.id);
  // Same criterion the stock actions enforce via requireStoreAccessForAction(…, 'can_manage_stock').
  const canManageStock = accessContext?.isOwner || accessContext?.permissions?.can_manage_stock === true;
  const canEdit = await getCanUpdateProductsService(subdomain);

  return (
    <div className="flex flex-col gap-4 h-full">
      <ProductDetailsCard
        product={product}
        subdomain={subdomain}
        canManageStock={canManageStock}
        canEdit={canEdit}
        activitySlot={
          <Suspense fallback={<Skeleton className="mx-3 mb-3 h-10 rounded-lg" />}>
            <ProductAdminTimelineFetcher productId={productId} subdomain={subdomain} />
          </Suspense>
        }
      />
    </div>
  );
}
