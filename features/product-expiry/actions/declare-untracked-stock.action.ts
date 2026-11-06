'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_EXPIRY_ERROR_MESSAGES, PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import { declareUntrackedStockSchema } from '@/features/product-expiry/schemas';
import type { DeclareUntrackedStockInput } from '@/features/product-expiry/schemas';
import { declareUntrackedStockService } from '@/features/product-expiry/services/declare-untracked-stock.service';
import { isStoreOwnerPendingDeletionData } from '@/features/stores/data/is-store-owner-pending-deletion.data';
import { requireStoreAccessForActionBySubdomain } from '@/features/stores/services';

/**
 * "Cargar como lote" (bloque 2): gives stock without a lot an expiry date,
 * without moving stock. Same permission and freeze as creating a lot.
 */
export async function declareUntrackedStockAction(subdomain: string, input: Record<string, unknown>) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();
    const accessContext = await requireStoreAccessForActionBySubdomain(subdomain, dbUser.id, 'can_manage_stock');

    if (await isStoreOwnerPendingDeletionData(accessContext.store.id, dbUser.id)) {
      throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.OWNER_PENDING_DELETION);
    }

    const validated = (await declareUntrackedStockSchema.validate(input, { abortEarly: false, stripUnknown: true })) as DeclareUntrackedStockInput;

    const batch = await declareUntrackedStockService({
      storeId: accessContext.store.id,
      variantId: validated.variantId,
      branchId: validated.branchId,
      quantity: validated.quantity,
      expiryDate: new Date(validated.expiryDate),
      batchCode: validated.batchCode ?? null,
      createdByUserId: dbUser.id,
    });

    revalidatePath('/[locale]/(private)/stores/[subdomain]/products', 'layout');

    return formatSuccess(PRODUCT_EXPIRY_SUCCESS_MESSAGES.UNTRACKED_STOCK_DECLARED, { id: batch.id });
  });
}
