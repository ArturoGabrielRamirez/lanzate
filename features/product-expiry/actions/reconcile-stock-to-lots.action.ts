'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_EXPIRY_ERROR_MESSAGES, PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import { reconcileStockToLotsSchema } from '@/features/product-expiry/schemas';
import type { ReconcileStockToLotsInput } from '@/features/product-expiry/schemas';
import { reconcileStockToLotsService } from '@/features/product-expiry/services/reconcile-stock-to-lots.service';
import { isStoreOwnerPendingDeletionData } from '@/features/stores/data/is-store-owner-pending-deletion.data';
import { requireStoreAccessForActionBySubdomain } from '@/features/stores/services';

/**
 * "Igualar el stock a los lotes" (bloque 2): sets a variant × branch's stock to
 * what its lots add up to, with a movement. Same permission as "Ajustar stock".
 */
export async function reconcileStockToLotsAction(subdomain: string, input: Record<string, unknown>) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();
    const accessContext = await requireStoreAccessForActionBySubdomain(subdomain, dbUser.id, 'can_manage_stock');

    if (await isStoreOwnerPendingDeletionData(accessContext.store.id, dbUser.id)) {
      throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.OWNER_PENDING_DELETION);
    }

    const validated = (await reconcileStockToLotsSchema.validate(input, { abortEarly: false, stripUnknown: true })) as ReconcileStockToLotsInput;

    const result = await reconcileStockToLotsService({
      storeId: accessContext.store.id,
      variantId: validated.variantId,
      branchId: validated.branchId,
      expectedStock: validated.expectedStock,
      expectedLots: validated.expectedLots,
      createdByUserId: dbUser.id,
    });

    revalidatePath('/[locale]/(private)/stores/[subdomain]/products', 'layout');

    return formatSuccess(PRODUCT_EXPIRY_SUCCESS_MESSAGES.STOCK_RECONCILED, result);
  });
}
