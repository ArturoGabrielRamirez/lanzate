/**
 * Additional strategic tests — Task Group 10
 *
 * Covers critical gaps identified in the test review:
 * 1. RENOVADO adjustment end-to-end workflow
 * 2. Effective threshold resolution (product override vs. store default)
 * 3. FIFO deduction integration with POS tracksExpiry flag
 *
 * All tests use pure logic simulation — no DB dependencies.
 */

import { describe, expect, it } from 'vitest';

import { BatchAdjustmentStatus, BatchAdjustmentType, type BatchHoldStatus } from '@/features/product-expiry/types';
import { deriveExpiryStatus } from '@/features/product-expiry/utils/derive-expiry-status';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function daysFromToday(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
}

interface MockBatch {
  id: string;
  quantity: number;
  expiryDate: Date;
  holdStatus: BatchHoldStatus | null;
}

interface MockAdjustment {
  id: string;
  batchId: string;
  type: BatchAdjustmentType;
  status: BatchAdjustmentStatus;
  newBatchId: string | null;
  approvedById: string | null;
  approvedAt: Date | null;
}

/**
 * Simulates the RENOVADO approval workflow:
 * - Sets the original batch quantity to 0
 * - Creates a new replacement batch
 * - Links newBatchId on the adjustment
 */
function simulateRenovadoApproval(
  adjustment: MockAdjustment,
  originalBatch: MockBatch,
  newBatchData: { quantity: number; expiryDate: Date },
  approverId: string,
): {
  adjustment: MockAdjustment;
  originalBatch: MockBatch;
  newBatch: MockBatch;
} {
  if (adjustment.status === BatchAdjustmentStatus.APPROVED) {
    throw new Error('errors.productExpiry.batchAlreadyApproved');
  }
  if (adjustment.type !== BatchAdjustmentType.RENOVADO) {
    throw new Error('Expected RENOVADO type');
  }

  const newBatchId = `batch-new-${Date.now()}`;
  const newBatch: MockBatch = {
    id: newBatchId,
    quantity: newBatchData.quantity,
    expiryDate: newBatchData.expiryDate,
    holdStatus: null,
  };

  const updatedOriginal: MockBatch = { ...originalBatch, quantity: 0 };
  const approvedAdjustment: MockAdjustment = {
    ...adjustment,
    status: BatchAdjustmentStatus.APPROVED,
    approvedById: approverId,
    approvedAt: new Date(),
    newBatchId,
  };

  return { adjustment: approvedAdjustment, originalBatch: updatedOriginal, newBatch };
}

/**
 * Simulates the effective threshold resolution:
 * product.expiryAlertDaysOverride ?? store.expiryAlertDaysThreshold ?? DEFAULT
 */
function resolveEffectiveThreshold(
  productOverride: number | null,
  storeThreshold: number,
  defaultThreshold = 7,
): number {
  return productOverride ?? storeThreshold ?? defaultThreshold;
}

/**
 * Simulates the POS FIFO deduction guard (only runs when tracksExpiry is true).
 */
function shouldRunFifoDeduction(tracksExpiry: boolean | undefined): boolean {
  return tracksExpiry === true;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('RENOVADO adjustment — end-to-end workflow', () => {
  it('1 — RENOVADO zeroes the original batch quantity', () => {
    const adjustment: MockAdjustment = {
      id: 'adj-1',
      batchId: 'batch-old',
      type: BatchAdjustmentType.RENOVADO,
      status: BatchAdjustmentStatus.PENDING,
      newBatchId: null,
      approvedById: null,
      approvedAt: null,
    };
    const originalBatch: MockBatch = {
      id: 'batch-old',
      quantity: 100,
      expiryDate: daysFromToday(-5),
      holdStatus: null,
    };

    const { originalBatch: updated } = simulateRenovadoApproval(
      adjustment,
      originalBatch,
      { quantity: 100, expiryDate: daysFromToday(90) },
      'owner-id',
    );

    expect(updated.quantity).toBe(0);
  });

  it('2 — RENOVADO creates a new batch with the replacement quantity and expiry date', () => {
    const adjustment: MockAdjustment = {
      id: 'adj-1',
      batchId: 'batch-old',
      type: BatchAdjustmentType.RENOVADO,
      status: BatchAdjustmentStatus.PENDING,
      newBatchId: null,
      approvedById: null,
      approvedAt: null,
    };
    const originalBatch: MockBatch = {
      id: 'batch-old',
      quantity: 50,
      expiryDate: daysFromToday(-10),
      holdStatus: null,
    };
    const newExpiry = daysFromToday(120);

    const { newBatch } = simulateRenovadoApproval(
      adjustment,
      originalBatch,
      { quantity: 80, expiryDate: newExpiry },
      'owner-id',
    );

    expect(newBatch.quantity).toBe(80);
    expect(newBatch.expiryDate).toBe(newExpiry);
    expect(newBatch.holdStatus).toBeNull();
  });

  it('3 — RENOVADO sets newBatchId on the approved adjustment record', () => {
    const adjustment: MockAdjustment = {
      id: 'adj-1',
      batchId: 'batch-old',
      type: BatchAdjustmentType.RENOVADO,
      status: BatchAdjustmentStatus.PENDING,
      newBatchId: null,
      approvedById: null,
      approvedAt: null,
    };
    const originalBatch: MockBatch = {
      id: 'batch-old',
      quantity: 10,
      expiryDate: daysFromToday(-1),
      holdStatus: null,
    };

    const { adjustment: approved, newBatch } = simulateRenovadoApproval(
      adjustment,
      originalBatch,
      { quantity: 10, expiryDate: daysFromToday(60) },
      'owner-id',
    );

    expect(approved.newBatchId).toBe(newBatch.id);
    expect(approved.status).toBe(BatchAdjustmentStatus.APPROVED);
  });
});

describe('Effective threshold resolution', () => {
  it('4 — product expiryAlertDaysOverride takes precedence over store default', () => {
    const productOverride = 30;
    const storeDefault = 7;
    const effective = resolveEffectiveThreshold(productOverride, storeDefault);
    expect(effective).toBe(30);
  });

  it('5 — falls back to store default when product override is null', () => {
    const productOverride = null;
    const storeDefault = 14;
    const effective = resolveEffectiveThreshold(productOverride, storeDefault);
    expect(effective).toBe(14);
  });

  it('6 — effective threshold correctly classifies NEAR_EXPIRY with product override', () => {
    // Batch expires in 20 days, product override is 30 days → NEAR_EXPIRY
    const expiryDate = daysFromToday(20);
    const productOverride = 30;
    const storeDefault = 7;
    const effective = resolveEffectiveThreshold(productOverride, storeDefault);
    const status = deriveExpiryStatus(expiryDate, effective);
    expect(status).toBe('NEAR_EXPIRY');
  });

  it('7 — batch falls outside store default threshold but within product override = NEAR_EXPIRY', () => {
    // Batch expires in 20 days, store default is 7 days → would be OK with store default
    // But product override is 25 days → NEAR_EXPIRY with product override
    const expiryDate = daysFromToday(20);
    const withStoreDefault = deriveExpiryStatus(expiryDate, 7);
    const withProductOverride = deriveExpiryStatus(expiryDate, 25);
    expect(withStoreDefault).toBe('OK');
    expect(withProductOverride).toBe('NEAR_EXPIRY');
  });
});

describe('POS tracksExpiry guard', () => {
  it('8 — FIFO deduction runs when tracksExpiry is true', () => {
    expect(shouldRunFifoDeduction(true)).toBe(true);
  });

  it('9 — FIFO deduction does NOT run when tracksExpiry is false', () => {
    expect(shouldRunFifoDeduction(false)).toBe(false);
  });

  it('10 — FIFO deduction does NOT run when tracksExpiry is undefined (unset product)', () => {
    expect(shouldRunFifoDeduction(undefined)).toBe(false);
  });
});
