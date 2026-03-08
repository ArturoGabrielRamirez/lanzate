'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatError, formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants/messages';
import { scanProductService } from '@/features/products/services/scan-product.service';
import type { ScanProductResult } from '@/features/products/types/scan-product.types';

/**
 * Scan Product Action
 *
 * Accepts a product photo via FormData, analyzes it with AI vision,
 * and returns structured product data (name, description, brand, price, variants).
 */
export async function scanProductAction(formData: FormData) {
  return actionWrapper<ScanProductResult>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const file = formData.get('file') as File | null;

    if (!file) {
      return formatError(PRODUCT_ERROR_MESSAGES.SCAN_NO_IMAGE);
    }

    const result = await scanProductService({ file }, dbUser.id);

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.SCAN_IDENTIFIED, result);
  });
}
