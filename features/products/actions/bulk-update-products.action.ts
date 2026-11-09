'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { fireLog } from '@/features/global/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import {
  bulkDeleteProductsService,
  bulkUpdateProductStatusService,
} from '@/features/products/services';
import type { BulkProductOperation } from '@/features/products/types/product.types';
import { revalidateStorefront } from '@/features/storefront/services/revalidate-storefront.service';
import { isStoreOwnerPendingDeletionData } from '@/features/stores/data/is-store-owner-pending-deletion.data';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Bulk Update Products Server Action
 *
 * Handles bulk operations on multiple products:
 * - Bulk delete: Permanently removes products
 * - Bulk archive: Sets status to ARCHIVED
 * - Bulk activate: Sets status to ACTIVE
 * - Bulk draft: Sets status to DRAFT
 * - Bulk status: Sets custom status
 *
 * Flow:
 * 1. Validate at least one product ID is provided
 * 2. Execute the requested bulk operation via the appropriate service
 * 3. Revalidate product list path
 * 4. Return success response with affected product count
 *
 * @param productIds - Array of product IDs to operate on
 * @param storeId - The store ID (for ownership validation)
 * @param operation - The bulk operation to perform
 * @returns ServerResponse with count of affected products
 *
 * @example
 * ```tsx
 * const result = await bulkUpdateProductsAction(
 *   ['id1', 'id2'],
 *   'store-id',
 *   { type: 'archive' }
 * );
 * if (!result.hasError) {
 *   console.log(`${result.payload.count} products archived`);
 * }
 * ```
 */
export async function bulkUpdateProductsAction(
  productIds: string[],
  storeId: string,
  operation: BulkProductOperation
) {
  return actionWrapper<{ count: number; skipped?: number }>(async () => {
    const { dbUser } = await requireAuth();

    await requireStoreAccessForAction(storeId, dbUser.id, 'can_update_products');

    if (productIds.length === 0) {
      throw new Error(PRODUCT_ERROR_MESSAGES.BULK_NO_SELECTION);
    }

    let count: number;
    let skipped = 0;
    let message: string;

    switch (operation.type) {
      case 'delete':
        // Only the delete branch creates/removes anything — archive/activate/
        // draft/status are reversible edits, so they're left out of this check
        // (docs/account-store-branch-lifecycle.md §7).
        if (await isStoreOwnerPendingDeletionData(storeId, dbUser.id)) {
          throw new Error(PRODUCT_ERROR_MESSAGES.OWNER_PENDING_DELETION);
        }
        // Products with an order in progress or batches with units are skipped
        // and counted (sales-bajo-archived-variant-stock.md, decision 4)
        ({ count, skipped } = await bulkDeleteProductsService(productIds, storeId, dbUser.id));
        message = skipped > 0 ? PRODUCT_SUCCESS_MESSAGES.BULK_DELETE_PARTIAL : PRODUCT_SUCCESS_MESSAGES.BULK_DELETE;
        break;

      case 'archive':
        count = await bulkUpdateProductStatusService(productIds, storeId, 'ARCHIVED');
        message = PRODUCT_SUCCESS_MESSAGES.BULK_ARCHIVE;
        break;

      case 'activate':
        count = await bulkUpdateProductStatusService(productIds, storeId, 'ACTIVE');
        message = PRODUCT_SUCCESS_MESSAGES.BULK_ACTIVATE;
        break;

      case 'draft':
        count = await bulkUpdateProductStatusService(productIds, storeId, 'DRAFT');
        message = PRODUCT_SUCCESS_MESSAGES.BULK_DRAFT;
        break;

      case 'status':
        count = await bulkUpdateProductStatusService(productIds, storeId, operation.status);
        message = PRODUCT_SUCCESS_MESSAGES.BULK_STATUS_UPDATE;
        break;

      default:
        throw new Error(PRODUCT_ERROR_MESSAGES.BULK_OPERATION_INVALID);
    }

    fireLog({
      userId: dbUser.id,
      storeId: storeId,
      action: ACTIVITY_ACTIONS.PRODUCT_BULK_UPDATED,
      entityType: ENTITY_TYPES.PRODUCT,
      entityId: 'BULK',
      detail: { key: `bulk_${operation.type}`, params: { count } },
      metadata: { productIds, operation: operation.type, count, skipped },
    });

    revalidatePath('/[locale]/dashboard/[storeSlug]/products');
    await revalidateStorefront({ storeId });

    return formatSuccess(message, { count, skipped }, skipped > 0 ? { count, skipped } : undefined);
  });
}
