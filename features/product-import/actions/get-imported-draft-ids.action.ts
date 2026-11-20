'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_IMPORT_SUCCESS_MESSAGES } from '@/features/product-import/constants/messages';
import { filterDraftProductIdsData } from '@/features/product-import/data/filter-draft-product-ids.data';
import { importedDraftIdsSchema } from '@/features/product-import/schemas/imported-draft-ids.schema';
import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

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
    await importedDraftIdsSchema.validate(productIds);

    const draftIds = await filterDraftProductIdsData(storeId, productIds);
    return formatSuccess(PRODUCT_IMPORT_SUCCESS_MESSAGES.CONTEXT, { draftIds });
  });
}
