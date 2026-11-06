"use server";

import { requireAuth } from "@/features/auth/utils";
import { actionWrapper } from "@/features/global/utils/action-wrapper";
import { formatSuccess } from "@/features/global/utils/format-response";
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from "@/features/products/constants/messages";
import { getVariantStockOverviewData } from "@/features/products/data/get-variant-stock-overview.data";
import { getVariantStoreIdData } from "@/features/products/data/get-variant-store-id.data";
import { requireStoreAccessForAction } from "@/features/stores/services/require-store-access.service";

/**
 * Get Variant Stock Overview Action
 *
 * Stock of a variant at every active branch plus what active storefront
 * reservations hold there — what the "Ajustar stock" dialog renders. Same
 * permission as adjusting (owner or employee with can_manage_stock).
 */
export async function getVariantStockOverviewAction(variantId: string) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const storeId = await getVariantStoreIdData(variantId);
    if (!storeId) throw new Error(PRODUCT_ERROR_MESSAGES.VARIANT_NOT_FOUND);

    await requireStoreAccessForAction(storeId, dbUser.id, "can_manage_stock");

    const overview = await getVariantStockOverviewData(variantId, storeId);
    if (!overview) throw new Error(PRODUCT_ERROR_MESSAGES.VARIANT_NOT_FOUND);

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.BRANCH_STOCK_FETCHED, overview);
  });
}
