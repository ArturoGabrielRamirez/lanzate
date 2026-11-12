'use server';

import * as yup from 'yup';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_IMPORT_ERROR_MESSAGES, PRODUCT_IMPORT_SUCCESS_MESSAGES } from '@/features/product-import/constants/messages';
import { MAX_IMPORT_ROWS } from '@/features/product-import/constants/product-import.constants';
import { filterDraftProductIdsData } from '@/features/product-import/data/filter-draft-product-ids.data';
import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

const idsSchema = yup
  .array()
  .of(yup.string().required(PRODUCT_IMPORT_ERROR_MESSAGES.SUMMARY_INVALID))
  .max(MAX_IMPORT_ROWS, PRODUCT_IMPORT_ERROR_MESSAGES.SUMMARY_INVALID)
  .required(PRODUCT_IMPORT_ERROR_MESSAGES.SUMMARY_INVALID);

/**
 * Get Imported Draft Ids Server Action
 *
 * The import screen remembers, in the browser, the ids of the products the last import created. Before offering
 * "Activar todos" it asks which of them are still drafts, so a product the person archived or deleted since is
 * never brought back by the bulk activation.
 */
export async function getImportedDraftIdsAction(storeId: string, productIds: string[]) {
  return actionWrapper<{ draftIds: string[] }>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);
    await requireStoreAccessForAction(storeId, dbUser.id, 'can_create_products');
    await idsSchema.validate(productIds);

    const draftIds = await filterDraftProductIdsData(storeId, productIds);
    return formatSuccess(PRODUCT_IMPORT_SUCCESS_MESSAGES.CONTEXT, { draftIds });
  });
}
