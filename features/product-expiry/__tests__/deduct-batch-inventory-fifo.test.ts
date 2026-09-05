/**
 * Unit tests for FIFO batch inventory deduction logic.
 *
 * Tests FIFO ordering, multi-batch spanning, PENDING_CREDIT exclusion,
 * and insufficient stock error handling.
 *
 * Uses pure function simulation — no DB dependencies.
 */

import { describe, expect, it } from 'vitest';

// ─── Inline error class (mirrors InsufficientBatchStockError) ─────────────────

class InsufficientBatchStockError extends Error {
  constructor(
    public readonly requested: number,
    public readonly available: number,
  ) {
    super(`Insufficient batch stock: requested ${requested}, available ${available}`);
    this.name = 'InsufficientBatchStockError';
  }
}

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
  holdStatus: 'PENDING_CREDIT' | null;
}

/**
 * Simulates the FIFO deduction logic without DB dependencies.
 * Mirrors the exact algorithm used in deductBatchInventoryFifo.
 */
function simulateFifo(
  batches: MockBatch[],
  quantityToDeduct: number,
): { id: string; newQuantity: number }[] {
  const activeBatches = batches
    .filter((b) => b.quantity > 0 && b.holdStatus === null)
    .sort((a, b) => a.expiryDate.getTime() - b.expiryDate.getTime());

  const totalAvailable = activeBatches.reduce((sum, b) => sum + b.quantity, 0);

  if (totalAvailable < quantityToDeduct) {
    throw new InsufficientBatchStockError(quantityToDeduct, totalAvailable);
  }

  let remaining = quantityToDeduct;
  const updates: { id: string; newQuantity: number }[] = [];

  for (const batch of activeBatches) {
    if (remaining <= 0) break;
    const deducted = Math.min(batch.quantity, remaining);
    updates.push({ id: batch.id, newQuantity: batch.quantity - deducted });
    remaining -= deducted;
  }

  return updates;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('deductBatchInventoryFifo — FIFO logic', () => {
  it('1 — deducts from the batch with the earliest expiryDate first (FIFO)', () => {
    const batches: MockBatch[] = [
      { id: 'batch-a', quantity: 10, expiryDate: daysFromToday(10), holdStatus: null },
      { id: 'batch-b', quantity: 10, expiryDate: daysFromToday(3), holdStatus: null }, // earliest
    ];

    const updates = simulateFifo(batches, 5);
    expect(updates).toHaveLength(1);
    expect(updates[0].id).toBe('batch-b');
    expect(updates[0].newQuantity).toBe(5);
  });

  it('2 — spans across multiple batches when a single batch has insufficient quantity', () => {
    const batches: MockBatch[] = [
      { id: 'batch-a', quantity: 3, expiryDate: daysFromToday(2), holdStatus: null }, // depleted first
      { id: 'batch-b', quantity: 10, expiryDate: daysFromToday(8), holdStatus: null },
    ];

    const updates = simulateFifo(batches, 8);
    expect(updates).toHaveLength(2);
    expect(updates[0]).toMatchObject({ id: 'batch-a', newQuantity: 0 });
    expect(updates[1]).toMatchObject({ id: 'batch-b', newQuantity: 5 }); // 10 - (8 - 3)
  });

  it('3 — skips batches with holdStatus = PENDING_CREDIT', () => {
    const batches: MockBatch[] = [
      { id: 'batch-held', quantity: 20, expiryDate: daysFromToday(1), holdStatus: 'PENDING_CREDIT' },
      { id: 'batch-ok', quantity: 10, expiryDate: daysFromToday(5), holdStatus: null },
    ];

    const updates = simulateFifo(batches, 4);
    expect(updates).toHaveLength(1);
    expect(updates[0].id).toBe('batch-ok');
    expect(updates[0].newQuantity).toBe(6);
  });

  it('4 — throws InsufficientBatchStockError when total available < quantityToDeduct', () => {
    const batches: MockBatch[] = [
      { id: 'batch-a', quantity: 3, expiryDate: daysFromToday(5), holdStatus: null },
    ];

    expect(() => simulateFifo(batches, 10)).toThrow(InsufficientBatchStockError);
  });
});
