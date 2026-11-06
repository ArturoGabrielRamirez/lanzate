/**
 * Count Pending Batch Adjustments Service
 *
 * How many reports of a store are waiting for approval, for the notice of the expiry page and the
 * counter of the reports page. The access check is the action's (who can see the expiry pages).
 */

import { countPendingBatchAdjustmentsData } from '@/features/product-expiry/data/count-pending-batch-adjustments.data';

export async function countPendingBatchAdjustmentsService(storeId: string): Promise<number> {
  return countPendingBatchAdjustmentsData(storeId);
}
