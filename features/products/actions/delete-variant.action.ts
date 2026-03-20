'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { deleteVariantService } from '@/features/products/services/delete-variant.service';

export async function deleteVariantAction(variantId: string, subdomain: string) {
  return actionWrapper<{ deleted?: boolean; convertedToSimple?: boolean }>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const result = await deleteVariantService(variantId, subdomain, dbUser.id);

    revalidatePath('/[locale]/(private)/stores/[subdomain]/products/[productId]');

    if (result.convertedToSimple) {
      return formatSuccess(PRODUCT_SUCCESS_MESSAGES.CONVERTED_TO_SIMPLE, { convertedToSimple: true });
    }

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.VARIANT_DELETED, { deleted: true });
  });
}
