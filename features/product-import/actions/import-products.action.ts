'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_IMPORT_SUCCESS_MESSAGES } from '@/features/product-import/constants/messages';
import { importProductsChunkSchema } from '@/features/product-import/schemas/import-products-chunk.schema';
import { importProductsChunkService } from '@/features/product-import/services/import-products-chunk.service';
import type {
  ImportProductsChunkInput,
  ImportProductsChunkResult,
} from '@/features/product-import/types/product-import.types';
import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { isStoreOwnerPendingDeletionData } from '@/features/stores/data/is-store-owner-pending-deletion.data';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Import Products Server Action
 *
 * Creates one chunk (up to 50) of the products of an import file as DRAFT products, with their opening
 * stock in `stockBranchId`. The client sends the file in chunks and adds the results up; the log and the
 * revalidation happen once, in `finishProductImportAction`.
 *
 * Same guards as `createProductAction`: signed in, `can_create_products`, owner not pending deletion.
 *
 * @returns One outcome per product: created (with its id) or skipped/failed (with the reason)
 */
export async function importProductsAction(input: ImportProductsChunkInput) {
  return actionWrapper<ImportProductsChunkResult>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const accessContext = await requireStoreAccessForAction(input.storeId, dbUser.id, 'can_create_products');

    if (await isStoreOwnerPendingDeletionData(input.storeId, dbUser.id)) {
      throw new Error(PRODUCT_ERROR_MESSAGES.OWNER_PENDING_DELETION);
    }

    await importProductsChunkSchema.validate(input, { abortEarly: false });

    const result = await importProductsChunkService(input, accessContext.store.ownerId);
    return formatSuccess(PRODUCT_IMPORT_SUCCESS_MESSAGES.CHUNK, result);
  });
}
