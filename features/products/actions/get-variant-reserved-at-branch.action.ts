'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { getInventoryAdjustContextData } from '@/features/products/data/get-inventory-adjust-context.data';
import { sumActiveReservedQuantity } from '@/features/sales/data/sum-active-reserved-quantity.data';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';
import { prisma } from '@/lib/prisma';

/**
 * Units of a variant at a branch that active storefront reservations hold — read before
 * adjusting stock (`stock-adjust-form.tsx`) so a merchant sees why a decrease might be rejected,
 * instead of finding out only from the error.
 */
export async function getVariantReservedAtBranchAction(variantId: string, branchId: string, storeId: string) {
  return actionWrapper<number>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    await requireStoreAccessForAction(storeId, dbUser.id, 'can_manage_stock');

    const { branch, variant } = await getInventoryAdjustContextData(variantId, branchId);
    if (!branch || branch.storeId !== storeId) throw new Error(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
    if (!variant || variant.product.storeId !== storeId) throw new Error(PRODUCT_ERROR_MESSAGES.VARIANT_NOT_FOUND);

    const reserved = await sumActiveReservedQuantity(prisma, variantId, branchId);
    return formatSuccess('', reserved);
  });
}
