"use server";

import { revalidatePath } from "next/cache";

import { requireAuth } from "@/features/auth/utils";
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from "@/features/global/constants/activity-log.constants";
import { fireLog } from "@/features/global/utils";
import { actionWrapper } from "@/features/global/utils/action-wrapper";
import { formatSuccess } from "@/features/global/utils/format-response";
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from "@/features/products/constants/messages";
import { getVariantStoreIdData } from "@/features/products/data/get-variant-store-id.data";
import { adjustVariantStockSchema } from "@/features/products/schemas/product.schema";
import { adjustVariantStockService } from "@/features/products/services/adjust-variant-stock.service";
import type { AdjustVariantStockInput } from "@/features/products/types/inventory.types";
import { requireStoreAccessForAction } from "@/features/stores/services/require-store-access.service";

/**
 * Adjust Variant Stock Action — "Ajustar stock"
 *
 * Sets a variant's stock at the branches the user changed, with the stock they
 * saw at each one (rejected if it changed meanwhile), a reason and an optional
 * note. Owner or employee with can_manage_stock. See adjustVariantStockData.
 */
export async function adjustVariantStockAction(input: AdjustVariantStockInput) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const validated = (await adjustVariantStockSchema.validate(input, {
      abortEarly: false,
      stripUnknown: true,
    })) as AdjustVariantStockInput;

    const storeId = await getVariantStoreIdData(validated.variantId);
    if (!storeId) throw new Error(PRODUCT_ERROR_MESSAGES.VARIANT_NOT_FOUND);

    await requireStoreAccessForAction(storeId, dbUser.id, "can_manage_stock");

    const applied = await adjustVariantStockService(validated, storeId, dbUser.id);

    if (applied.length > 0) {
      const delta = applied.reduce((sum, a) => sum + a.newQuantity - a.previousQuantity, 0);
      fireLog({
        userId: dbUser.id,
        storeId,
        action: ACTIVITY_ACTIONS.INVENTORY_UPDATED,
        entityType: ENTITY_TYPES.VARIANT,
        entityId: validated.variantId,
        detail: { key: "inventoryAdjusted", params: { delta: delta > 0 ? `+${delta}` : String(delta) } },
        metadata: { reason: validated.reason, note: validated.note ?? null, adjustments: applied },
      });
    }

    revalidatePath("/[locale]/(private)/stores/[subdomain]/products", "layout");

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.STOCK_ADJUSTED, { applied });
  });
}
