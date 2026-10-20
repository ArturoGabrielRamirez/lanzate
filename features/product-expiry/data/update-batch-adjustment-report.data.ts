/**
 * Update Batch Adjustment Report Data Function
 *
 * Edits a PENDING BatchAdjustment in place (type/reason/costAmount) — used
 * when a report is edited before it's approved. Never touches an APPROVED
 * row; that guard lives in update-batch-adjustment-report.service.ts.
 */


import { prisma } from '@/features/core';
import type { PrismaTransactionClient } from '@/features/global/types';
import type { UpdateBatchAdjustmentReportDataInput } from '@/features/product-expiry/types';

import type { BatchAdjustment } from '@prisma/client';

export async function updateBatchAdjustmentReportData(
  input: UpdateBatchAdjustmentReportDataInput,
  tx?: PrismaTransactionClient,
): Promise<BatchAdjustment> {
  const client = tx ?? prisma;
  return client.batchAdjustment.update({
    where: { id: input.adjustmentId },
    data: {
      type: input.type,
      reason: input.reason,
      costAmount: input.costAmount ?? null,
    },
  });
}
