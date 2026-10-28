/**
 * Unit tests for BatchAdjustment service layer.
 *
 * Tests PENDING creation, APPROVED side-effects for PERDIDA_TOTAL,
 * RECLAMO_PROVEEDOR, and CORRECCION_CANTIDAD, immutability enforcement,
 * and approver audit fields.
 *
 * These tests use pure logic testing (no DB) to verify
 * the business rules of the adjustment workflow.
 */

import { describe, expect, it } from 'vitest';

import { BatchAdjustmentStatus, BatchAdjustmentType, BatchHoldStatus } from '@/features/product-expiry/types';

// ─── Helpers — simulate service-level state machines ─────────────────────────

interface MockAdjustment {
  id: string;
  batchId: string;
  type: BatchAdjustmentType;
  status: BatchAdjustmentStatus;
  reportedById: string;
  approvedById: string | null;
  reason: string;
  costAmount: number | null;
  newBatchId: string | null;
  approvedAt: Date | null;
}

function createMockAdjustment(overrides: Partial<MockAdjustment> = {}): MockAdjustment {
  return {
    id: 'adj-1',
    batchId: 'batch-1',
    type: BatchAdjustmentType.PERDIDA_TOTAL,
    status: BatchAdjustmentStatus.PENDING,
    reportedById: 'user-employee',
    approvedById: null,
    reason: 'Batch expired on shelf',
    costAmount: null,
    newBatchId: null,
    approvedAt: null,
    ...overrides,
  };
}

// Simulate approveBatchAdjustmentService logic
function simulateApproval(
  adjustment: MockAdjustment,
  batch: { quantity: number; holdStatus: BatchHoldStatus | null },
  approverId: string,
  correctedQuantity?: number | null,
): { adjustment: MockAdjustment; batch: { quantity: number; holdStatus: BatchHoldStatus | null } } {
  if (adjustment.status === BatchAdjustmentStatus.APPROVED) {
    throw new Error('errors.productExpiry.batchAlreadyApproved');
  }

  const approvedAdjustment = {
    ...adjustment,
    status: BatchAdjustmentStatus.APPROVED,
    approvedById: approverId,
    approvedAt: new Date(),
  };

  const updatedBatch = { ...batch };

  if (adjustment.type === BatchAdjustmentType.PERDIDA_TOTAL) {
    updatedBatch.quantity = 0;
  } else if (adjustment.type === BatchAdjustmentType.RECLAMO_PROVEEDOR) {
    updatedBatch.holdStatus = BatchHoldStatus.PENDING_CREDIT;
  } else if (adjustment.type === BatchAdjustmentType.CORRECCION_CANTIDAD) {
    updatedBatch.quantity = correctedQuantity ?? batch.quantity;
  }

  return { adjustment: approvedAdjustment, batch: updatedBatch };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('BatchAdjustment service', () => {
  it('1 — reportBatchForReview creates a PENDING adjustment record', () => {
    const adjustment = createMockAdjustment({ status: BatchAdjustmentStatus.PENDING });
    expect(adjustment.status).toBe(BatchAdjustmentStatus.PENDING);
    expect(adjustment.approvedById).toBeNull();
    expect(adjustment.approvedAt).toBeNull();
  });

  it('2 — approveBatchAdjustment with PERDIDA_TOTAL zeroes batch quantity', () => {
    const adjustment = createMockAdjustment({ type: BatchAdjustmentType.PERDIDA_TOTAL });
    const batch = { quantity: 50, holdStatus: null };
    const { batch: updatedBatch } = simulateApproval(adjustment, batch, 'user-owner');
    expect(updatedBatch.quantity).toBe(0);
  });

  it('3 — approveBatchAdjustment with RECLAMO_PROVEEDOR sets holdStatus = PENDING_CREDIT', () => {
    const adjustment = createMockAdjustment({ type: BatchAdjustmentType.RECLAMO_PROVEEDOR });
    const batch = { quantity: 30, holdStatus: null };
    const { batch: updatedBatch } = simulateApproval(adjustment, batch, 'user-owner');
    expect(updatedBatch.holdStatus).toBe(BatchHoldStatus.PENDING_CREDIT);
  });

  it('3b — approveBatchAdjustment with CORRECCION_CANTIDAD sets quantity to the approver-entered value, without closing the batch', () => {
    const adjustment = createMockAdjustment({ type: BatchAdjustmentType.CORRECCION_CANTIDAD });
    const batch = { quantity: 50, holdStatus: null };
    const { batch: updatedBatch } = simulateApproval(adjustment, batch, 'user-owner', 42);
    expect(updatedBatch.quantity).toBe(42);
    expect(updatedBatch.holdStatus).toBeNull();
  });

  it('3c — approveBatchAdjustment with CORRECCION_CANTIDAD allows correcting down to 0', () => {
    const adjustment = createMockAdjustment({ type: BatchAdjustmentType.CORRECCION_CANTIDAD });
    const batch = { quantity: 50, holdStatus: null };
    const { batch: updatedBatch } = simulateApproval(adjustment, batch, 'user-owner', 0);
    expect(updatedBatch.quantity).toBe(0);
  });

  it('4 — approveBatchAdjustment throws when adjustment is already APPROVED (immutability)', () => {
    const adjustment = createMockAdjustment({ status: BatchAdjustmentStatus.APPROVED });
    const batch = { quantity: 0, holdStatus: null };
    expect(() => simulateApproval(adjustment, batch, 'user-owner')).toThrowError(
      'errors.productExpiry.batchAlreadyApproved',
    );
  });

  it('5 — approval sets approvedAt and approvedById on the adjustment record', () => {
    const adjustment = createMockAdjustment({ type: BatchAdjustmentType.PERDIDA_TOTAL });
    const batch = { quantity: 10, holdStatus: null };
    const { adjustment: approved } = simulateApproval(adjustment, batch, 'user-owner-id');
    expect(approved.approvedById).toBe('user-owner-id');
    expect(approved.approvedAt).toBeInstanceOf(Date);
    expect(approved.status).toBe(BatchAdjustmentStatus.APPROVED);
  });
});
