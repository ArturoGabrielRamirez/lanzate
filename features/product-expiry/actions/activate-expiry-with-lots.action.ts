'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { fireLog } from '@/features/global/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { toFieldsChangedDetail } from '@/features/global/utils/get-changed-fields';
import { PRODUCT_EXPIRY_ERROR_MESSAGES, PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import { activateExpiryWithLotsSchema } from '@/features/product-expiry/schemas';
import type { ActivateExpiryWithLotsInput } from '@/features/product-expiry/schemas';
import { activateExpiryWithLotsService } from '@/features/product-expiry/services/activate-expiry-with-lots.service';
import { revalidateStorefront } from '@/features/storefront/services/revalidate-storefront.service';
import { isStoreOwnerPendingDeletionData } from '@/features/stores/data/is-store-owner-pending-deletion.data';
import { requireStoreAccessForActionBySubdomain } from '@/features/stores/services';

/**
 * Activates expiry tracking and creates the initial lots of all the stock without lot, in one transaction
 * (spec 4.2). It needs both `can_update_products` (turns tracking on) and `can_manage_stock` (creates lots);
 * the owner passes. Stock does not move, so there are no stock events or notifications.
 */
export async function activateExpiryWithLotsAction(subdomain: string, input: Record<string, unknown>) {
  return actionWrapper<{ lotsCreated: number }>(async () => {
    const { dbUser } = await requireAuth();
    await requireStoreAccessForActionBySubdomain(subdomain, dbUser.id, 'can_update_products');
    const accessContext = await requireStoreAccessForActionBySubdomain(subdomain, dbUser.id, 'can_manage_stock');
    const storeId = accessContext.store.id;

    if (await isStoreOwnerPendingDeletionData(storeId, dbUser.id)) {
      throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.OWNER_PENDING_DELETION);
    }

    const validated = (await activateExpiryWithLotsSchema.validate(input, {
      abortEarly: false,
      stripUnknown: true,
    })) as ActivateExpiryWithLotsInput;

    const { lotsCreated } = await activateExpiryWithLotsService({
      storeId,
      productId: validated.productId,
      expectedGaps: validated.expectedGaps,
      lots: validated.lots,
      createdByUserId: dbUser.id,
    });

    fireLog({
      userId: dbUser.id,
      storeId,
      action: ACTIVITY_ACTIONS.PRODUCT_UPDATED,
      entityType: ENTITY_TYPES.PRODUCT,
      entityId: validated.productId,
      detail: toFieldsChangedDetail(['tracksExpiry']),
    });

    // Layout covers the detail, the list and products/expiry
    revalidatePath('/[locale]/(private)/stores/[subdomain]/products', 'layout');
    await revalidateStorefront({ storeId });

    return formatSuccess(PRODUCT_EXPIRY_SUCCESS_MESSAGES.EXPIRY_ACTIVATED_WITH_LOTS, { lotsCreated });
  });
}
