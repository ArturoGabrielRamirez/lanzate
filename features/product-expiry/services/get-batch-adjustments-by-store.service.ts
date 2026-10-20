/**
 * Get Batch Adjustments By Store Service
 *
 * Thin pass-through to the data layer — unlike get-batches-by-store.service.ts,
 * there's no post-fetch enrichment needed here: status/type are real
 * BatchAdjustment columns already filtered in the Prisma `where`, not derived
 * fields computed at read time.
 */

import { getBatchAdjustmentsByStoreData } from '@/features/product-expiry/data/get-batch-adjustments-by-store.data';
import type {
  GetBatchAdjustmentsByStoreServiceInput,
  GetBatchAdjustmentsByStoreServiceResult,
} from '@/features/product-expiry/types';

export async function getBatchAdjustmentsByStoreService({
  storeId,
  filters,
}: GetBatchAdjustmentsByStoreServiceInput): Promise<GetBatchAdjustmentsByStoreServiceResult> {
  return getBatchAdjustmentsByStoreData({ storeId, filters });
}
