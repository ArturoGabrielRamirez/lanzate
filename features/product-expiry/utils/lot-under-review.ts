import { BatchAdjustmentType } from '@/features/product-expiry/types';

import type { Prisma } from '@prisma/client';


/**
 * Lot Under Review (bloque 4, M13)
 *
 * While a lot has a PENDING report of one of these types, it isn't sold, given
 * to an online order or transferred — like a lot on supplier claim — until the
 * report is approved or rejected. A quantity correction doesn't stop sales:
 * the units are real, only the number is off.
 */
export const SALE_BLOCKING_REPORT_TYPES: BatchAdjustmentType[] = [
  BatchAdjustmentType.PERDIDA_TOTAL,
  BatchAdjustmentType.CARGA_ERRONEA,
  BatchAdjustmentType.RECLAMO_PROVEEDOR,
  BatchAdjustmentType.RENOVADO,
];

/** Whether a report of this type stops the lot's sales while it is pending. */
export function blocksSales(type: BatchAdjustmentType | string): boolean {
  return (SALE_BLOCKING_REPORT_TYPES as string[]).includes(type);
}

/** ProductBatch.adjustments filter: the pending reports that stop sales. */
export const PENDING_BLOCKING_REPORT_WHERE: Prisma.BatchAdjustmentWhereInput = {
  status: 'PENDING',
  type: { in: SALE_BLOCKING_REPORT_TYPES },
};

/** ProductBatch where: lots that are NOT under review. */
export const NOT_UNDER_REVIEW_WHERE: Prisma.ProductBatchWhereInput = {
  adjustments: { none: PENDING_BLOCKING_REPORT_WHERE },
};
