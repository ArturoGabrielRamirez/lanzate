'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { fireLog } from '@/features/global/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { fireNotification } from '@/features/notifications/utils/fire-notification';
import { PRODUCT_IMPORT_SUCCESS_MESSAGES } from '@/features/product-import/constants/messages';
import { finishProductImportSchema } from '@/features/product-import/schemas/finish-product-import.schema';
import type { FinishProductImportInput } from '@/features/product-import/types/product-import.types';
import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { revalidateStorefront } from '@/features/storefront/services/revalidate-storefront.service';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Finish Product Import Server Action
 *
 * Called once when the last chunk is done: writes ONE activity-log entry with the totals and revalidates
 * the product lists and the storefront (chunks do neither, so a 5,000-row file does not log 200 times).
 * The totals are the client's sum of the chunk results; they only feed the log.
 */
export async function finishProductImportAction(input: FinishProductImportInput) {
  return actionWrapper<{ created: number }>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);
    await requireStoreAccessForAction(input.storeId, dbUser.id, 'can_create_products');
    await finishProductImportSchema.validate(input, { abortEarly: false });

    const { storeId, created, skipped, failed } = input;

    if (created + skipped + failed > 0) {
      fireLog({
        userId: dbUser.id,
        storeId,
        action: ACTIVITY_ACTIONS.PRODUCT_IMPORTED,
        entityType: ENTITY_TYPES.PRODUCT,
        entityId: 'IMPORT',
        detail: { key: 'product_imported', params: { count: created, skipped, failed } },
        metadata: { created, skipped, failed },
      });
    }

    // One summary for the rest of the team (owner and employees who can create products), not one per product
    if (created > 0) {
      fireNotification({
        storeId,
        type: 'PRODUCTS_IMPORTED',
        payload: { count: created },
        permission: 'can_create_products',
        excludeUserId: dbUser.id,
      });
    }

    revalidatePath('/[locale]/dashboard/[storeSlug]/products');
    revalidatePath('/[locale]/(private)/stores/[subdomain]/products', 'layout');
    await revalidateStorefront({ storeId });

    return formatSuccess(PRODUCT_IMPORT_SUCCESS_MESSAGES.FINISH, { created });
  });
}
