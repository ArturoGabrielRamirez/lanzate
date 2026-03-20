'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { deleteVariantService } from '@/features/products/services/delete-variant.service';

export async function deleteVariantAction(variantId: string, subdomain: string) {
  return actionWrapper<{ deleted?: boolean; convertedToSimple?: boolean }>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const result = await deleteVariantService(variantId, subdomain, dbUser.id);

    try {
      void insertActivityLog({
        userId: dbUser.id,
        action: ACTIVITY_ACTIONS.VARIANT_DELETED,
        entityType: ENTITY_TYPES.VARIANT,
        entityId: variantId,
      });
    } catch (e) {
      console.error('[deleteVariantAction] Log error:', e);
    }

    revalidatePath('/[locale]/(private)/stores/[subdomain]/products/[productId]');

    if (result.convertedToSimple) {
      return formatSuccess(PRODUCT_SUCCESS_MESSAGES.CONVERTED_TO_SIMPLE, { convertedToSimple: true });
    }

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.VARIANT_DELETED, { deleted: true });
  });
}
