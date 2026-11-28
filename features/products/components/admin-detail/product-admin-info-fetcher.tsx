import { requireAuth } from "@/features/auth/utils";
import { notFoundOrThrow } from "@/features/global/utils/not-found-or-throw";
import { getProductAdminDetailAction } from "@/features/products/actions/get-product-admin-detail.action";
import { ProductDetailsCard } from "@/features/products/components/admin-detail/product-details-card";
import { getCanManageStockService } from "@/features/products/services/get-can-manage-stock.service";
import { getCanUpdateProductsService } from "@/features/products/services/get-can-update-products.service";
import type { ProductAdminInfoFetcherProps } from "@/features/products/types/components";

/**
 * The product details card. The "Product's activity" timeline (`ProductAdminTimelineFetcher`, passed
 * as the card's `activitySlot`) is hidden for now: the component stays in place, so showing it again
 * is passing the slot back.
 */
export async function ProductAdminInfoFetcher({
  productId,
  subdomain,
}: ProductAdminInfoFetcherProps) {
  const result = await getProductAdminDetailAction(productId, subdomain);

  if (result.hasError || !result.payload) notFoundOrThrow(result);

  const product = result.payload;
  const [canEdit, canManageStock] = await Promise.all([
    getCanUpdateProductsService(subdomain),
    getCanManageStockService(subdomain),
  ]);

  return (
    <div className="flex flex-col gap-4 h-full">
      <ProductDetailsCard
        product={product}
        subdomain={subdomain}
        canEdit={canEdit}
        canManageStock={canManageStock}
      />
    </div>
  );
}
