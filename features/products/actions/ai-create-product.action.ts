'use server';

import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatError, formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants/messages';
import { aiCreateProductService } from '@/features/products/services/ai-create-product.service';
import type { ScanProductResult } from '@/features/products/types/scan-product.types';

/**
 * AI Create Product Action
 *
 * Accepts a free-text product description via FormData, generates structured
 * product data using AI, and returns it for pre-filling the creation form.
 */
export async function aiCreateProductAction(formData: FormData) {
  return actionWrapper<ScanProductResult>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const description = formData.get('description') as string | null;

    if (!description?.trim()) {
      return formatError(PRODUCT_ERROR_MESSAGES.AI_DESCRIPTION_REQUIRED);
    }

    const result = await aiCreateProductService({ description: description.trim() }, dbUser.id);

    try {
      void insertActivityLog({
        userId: dbUser.id,
        action: ACTIVITY_ACTIONS.PRODUCT_AI_CREATED,
        entityType: ENTITY_TYPES.PRODUCT,
        entityId: 'AI_DRAFT',
      });
    } catch (e) {
      console.error('[aiCreateProductAction] Log error:', e);
    }

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.AI_GENERATED, result);
  });
}
