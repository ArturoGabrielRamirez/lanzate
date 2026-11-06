'use server';

import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { fireLog } from '@/features/global/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { fireNotification } from '@/features/notifications/utils/fire-notification';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { duplicateProductService } from '@/features/products/services/duplicate-product.service';
import { revalidateStorefront } from '@/features/storefront/services/revalidate-storefront.service';
import { isStoreOwnerPendingDeletionData } from '@/features/stores/data/is-store-owner-pending-deletion.data';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Duplicate Product Server Action
 *
 * Clones a product (name + " (copia)", status DRAFT, stock reset to 0).
 *
 * @param productId - The product to duplicate
 * @param storeId - The store ID (ownership validation)
 * @returns ServerResponse with the new product id and name
 */
export async function duplicateProductAction(productId: string, storeId: string) {
    return actionWrapper<{ id: string; name: string }>(async () => {
        const { dbUser } = await requireAuth();

        await requireStoreAccessForAction(storeId, dbUser.id, 'can_create_products');

        if (await isStoreOwnerPendingDeletionData(storeId, dbUser.id)) {
            throw new Error(PRODUCT_ERROR_MESSAGES.OWNER_PENDING_DELETION);
        }

        const newProduct = await duplicateProductService(productId, storeId);

        fireLog({
            userId: dbUser.id,
            storeId,
            action: ACTIVITY_ACTIONS.PRODUCT_CREATED,
            entityType: ENTITY_TYPES.PRODUCT,
            entityId: newProduct.id,
        });

        fireNotification({
            storeId,
            type: 'PRODUCT_CREATED',
            payload: { productId: newProduct.id, productName: newProduct.name },
            excludeUserId: dbUser.id,
        });

        await revalidateStorefront({ storeId });

        return formatSuccess(PRODUCT_SUCCESS_MESSAGES.DUPLICATE, newProduct);
    });
}
