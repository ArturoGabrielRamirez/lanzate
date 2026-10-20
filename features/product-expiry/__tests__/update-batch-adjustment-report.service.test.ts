/**
 * Regression tests for the "Editar reporte" bug: updateBatchAdjustmentReportService
 * must actually update the existing PENDING BatchAdjustment in place, instead
 * of going through the create path (which always rejects because a PENDING
 * adjustment already exists for the batch being "edited").
 *
 * Mocks `@/features/core` directly — same convention as
 * resolve-batch-hold.service.test.ts.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockFindUnique = vi.fn();
const mockUpdate = vi.fn();

vi.mock('@/features/core', () => ({
  prisma: {
    batchAdjustment: {
      findUnique: (...args: unknown[]) => mockFindUnique(...args),
      update: (...args: unknown[]) => mockUpdate(...args),
    },
  },
}));

import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { updateBatchAdjustmentReportService } from '@/features/product-expiry/services/update-batch-adjustment-report.service';
import { BatchAdjustmentType } from '@/features/product-expiry/types';

const ADJUSTMENT_ID = 'adjustment-001';
const STORE_ID = 'store-001';

function baseInput() {
  return {
    adjustmentId: ADJUSTMENT_ID,
    storeId: STORE_ID,
    type: BatchAdjustmentType.CARGA_ERRONEA,
    reason: 'Motivo corregido',
    costAmount: null,
    isOwnerOrHasManageStock: true,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('updateBatchAdjustmentReportService', () => {
  it('throws ADJUSTMENT_NOT_FOUND when the adjustment does not exist, and never calls update', async () => {
    mockFindUnique.mockResolvedValue(null);

    await expect(updateBatchAdjustmentReportService(baseInput())).rejects.toThrow(
      PRODUCT_EXPIRY_ERROR_MESSAGES.ADJUSTMENT_NOT_FOUND,
    );
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('throws UNAUTHORIZED when the adjustment belongs to a different store', async () => {
    mockFindUnique.mockResolvedValue({
      id: ADJUSTMENT_ID,
      status: 'PENDING',
      batch: { storeId: 'other-store' },
    });

    await expect(updateBatchAdjustmentReportService(baseInput())).rejects.toThrow(
      PRODUCT_EXPIRY_ERROR_MESSAGES.UNAUTHORIZED,
    );
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('throws BATCH_ALREADY_APPROVED when the adjustment is no longer PENDING, and never calls update', async () => {
    mockFindUnique.mockResolvedValue({
      id: ADJUSTMENT_ID,
      status: 'APPROVED',
      batch: { storeId: STORE_ID },
    });

    await expect(updateBatchAdjustmentReportService(baseInput())).rejects.toThrow(
      PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_ALREADY_APPROVED,
    );
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('updates the existing PENDING adjustment with the new type/reason/costAmount', async () => {
    mockFindUnique.mockResolvedValue({
      id: ADJUSTMENT_ID,
      status: 'PENDING',
      batch: { storeId: STORE_ID },
    });
    mockUpdate.mockResolvedValue({ id: ADJUSTMENT_ID, status: 'PENDING' });

    const input = baseInput();
    await updateBatchAdjustmentReportService(input);

    expect(mockUpdate).toHaveBeenCalledTimes(1);
    expect(mockUpdate).toHaveBeenCalledWith({
      where: { id: ADJUSTMENT_ID },
      data: {
        type: input.type,
        reason: input.reason,
        costAmount: null,
      },
    });
  });
});
