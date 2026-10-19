/**
 * Regression tests for docs/inventory-batches-expiry.md, hallazgo 2:
 *
 * Every place that resyncs VariantInventory to `SUM(active batches)` must take
 * a `FOR UPDATE` row-lock on the VariantInventory row (same convention as
 * `computeAvailableQuantity` in get-available-quantity.data.ts) BEFORE reading
 * the ProductBatch aggregate, inside the same transaction. Otherwise a
 * concurrent sale that locks+decrements the same row can run between the
 * stale read and this absolute-value write, and get silently overwritten.
 *
 * This is a true concurrency bug — not reproducible with a single-threaded
 * unit test against mocks. What IS testable here, and what regresses if
 * someone reorders the code again, is call ORDER: `$executeRaw` (the lock)
 * must be invoked, and it must be invoked before `productBatch.aggregate`,
 * in every one of the 5 affected blocks:
 *   1. create-batch.service.ts
 *   2. approve-batch-adjustment.service.ts — PERDIDA_TOTAL branch
 *   3. approve-batch-adjustment.service.ts — RENOVADO branch
 *   4. approve-batch-adjustment.service.ts — CARGA_ERRONEA branch
 *   5. approve-batch-adjustment.service.ts — CORRECCION_CANTIDAD branch
 * All 4 branches in approve-batch-adjustment.service.ts share one
 * `resyncVariantInventoryFromBatches` helper, so this file also guards that
 * refactor: a reorder inside the helper would break every branch at once.
 * (resolve-batch-hold.service.ts's partial-credit branch has its own test in
 * resolve-batch-hold.service.test.ts.)
 *
 * Mocks `@/features/core` directly — same convention as
 * resolve-batch-hold.service.test.ts.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockProductFindUnique = vi.fn();
const mockBranchFindUnique = vi.fn();
const mockAlertSettingsFindUnique = vi.fn();
const mockBatchAdjustmentFindUnique = vi.fn();
const mockTransaction = vi.fn();

vi.mock('@/features/core', () => ({
  prisma: {
    product: { findUnique: (...args: unknown[]) => mockProductFindUnique(...args) },
    branch: { findUnique: (...args: unknown[]) => mockBranchFindUnique(...args) },
    storeAlertSettings: { findUnique: (...args: unknown[]) => mockAlertSettingsFindUnique(...args) },
    batchAdjustment: { findUnique: (...args: unknown[]) => mockBatchAdjustmentFindUnique(...args) },
    $transaction: (...args: unknown[]) => mockTransaction(...args),
  },
}));

import { BatchAdjustmentType } from '@/features/product-expiry/types';
import { approveBatchAdjustmentService } from '@/features/product-expiry/services/approve-batch-adjustment.service';
import { createBatchService } from '@/features/product-expiry/services/create-batch.service';

const STORE_ID = 'store-001';
const PRODUCT_ID = 'product-001';
const BRANCH_ID = 'branch-001';
const VARIANT_ID = 'variant-001';

function expectLockBeforeAggregate(
  mockExecuteRaw: ReturnType<typeof vi.fn>,
  mockAggregate: ReturnType<typeof vi.fn>,
) {
  expect(mockExecuteRaw).toHaveBeenCalledTimes(1);
  expect(mockAggregate).toHaveBeenCalledTimes(1);
  expect(mockExecuteRaw.mock.invocationCallOrder[0]).toBeLessThan(
    mockAggregate.mock.invocationCallOrder[0],
  );

  const sqlArg = mockExecuteRaw.mock.calls[0][0];
  const sqlText = String(sqlArg?.sql ?? sqlArg);
  expect(sqlText).toContain('variant_inventory');
  expect(sqlText).toContain('FOR UPDATE');
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('createBatchService — VariantInventory lock ordering (hallazgo 2)', () => {
  it('takes a FOR UPDATE lock on variant_inventory before reading the batch aggregate', async () => {
    mockProductFindUnique.mockResolvedValue({ id: PRODUCT_ID, tracksExpiry: true, expiryAlertDaysOverride: null });
    mockBranchFindUnique.mockResolvedValue({ id: BRANCH_ID });
    mockAlertSettingsFindUnique.mockResolvedValue({ expiryAlertDaysThreshold: 7 });

    const mockExecuteRaw = vi.fn().mockResolvedValue(undefined);
    const mockAggregate = vi.fn().mockResolvedValue({ _sum: { quantity: 15 } });

    mockTransaction.mockImplementation(async (callback: (tx: unknown) => unknown) => {
      const tx = {
        $executeRaw: mockExecuteRaw,
        productVariant: { findFirst: vi.fn() },
        productBatch: {
          create: vi.fn().mockResolvedValue({
            id: 'batch-new',
            variantId: VARIANT_ID,
            branchId: BRANCH_ID,
            expiryDate: new Date(),
            quantity: 15,
          }),
          aggregate: mockAggregate,
        },
        variantInventory: { upsert: vi.fn().mockResolvedValue({}) },
      };
      return callback(tx);
    });

    await createBatchService({
      storeId: STORE_ID,
      productId: PRODUCT_ID,
      variantId: VARIANT_ID,
      branchId: BRANCH_ID,
      quantity: 15,
      expiryDate: new Date(),
      receivedAt: new Date(),
    });

    expectLockBeforeAggregate(mockExecuteRaw, mockAggregate);
  });
});

describe('approveBatchAdjustmentService — VariantInventory lock ordering (hallazgo 2)', () => {
  function makeAdjustment(type: BatchAdjustmentType, overrides: Record<string, unknown> = {}) {
    return {
      id: 'adj-001',
      batchId: 'batch-001',
      type,
      status: 'PENDING',
      batch: {
        id: 'batch-001',
        storeId: STORE_ID,
        productId: PRODUCT_ID,
        variantId: VARIANT_ID,
        branchId: BRANCH_ID,
        batchCode: null,
        quantity: 20,
        expiryDate: new Date(),
      },
      ...overrides,
    };
  }

  function baseInput(overrides: Record<string, unknown> = {}) {
    return {
      adjustmentId: 'adj-001',
      approvedById: 'user-owner',
      isOwnerOrAdmin: true,
      storeId: STORE_ID,
      ...overrides,
    };
  }

  it('PERDIDA_TOTAL — locks variant_inventory before reading the batch aggregate', async () => {
    mockBatchAdjustmentFindUnique.mockResolvedValue(makeAdjustment(BatchAdjustmentType.PERDIDA_TOTAL));

    const mockExecuteRaw = vi.fn().mockResolvedValue(undefined);
    const mockAggregate = vi.fn().mockResolvedValue({ _sum: { quantity: 0 } });

    mockTransaction.mockImplementation(async (callback: (tx: unknown) => unknown) => {
      const tx = {
        $executeRaw: mockExecuteRaw,
        productBatch: {
          update: vi.fn().mockResolvedValue({ id: 'batch-001', quantity: 0 }),
          aggregate: mockAggregate,
        },
        variantInventory: { upsert: vi.fn().mockResolvedValue({}) },
        batchAdjustment: {
          update: vi.fn().mockResolvedValue({ id: 'adj-001', status: 'APPROVED' }),
        },
      };
      return callback(tx);
    });

    await approveBatchAdjustmentService(baseInput());

    expectLockBeforeAggregate(mockExecuteRaw, mockAggregate);
  });

  it('RENOVADO — locks variant_inventory before reading the batch aggregate', async () => {
    mockBatchAdjustmentFindUnique.mockResolvedValue(makeAdjustment(BatchAdjustmentType.RENOVADO));

    const mockExecuteRaw = vi.fn().mockResolvedValue(undefined);
    const mockAggregate = vi.fn().mockResolvedValue({ _sum: { quantity: 20 } });

    mockTransaction.mockImplementation(async (callback: (tx: unknown) => unknown) => {
      const tx = {
        $executeRaw: mockExecuteRaw,
        productBatch: {
          update: vi.fn().mockResolvedValue({ id: 'batch-001', quantity: 0 }),
          create: vi.fn().mockResolvedValue({ id: 'batch-new', variantId: VARIANT_ID, branchId: BRANCH_ID }),
          aggregate: mockAggregate,
        },
        variantInventory: { upsert: vi.fn().mockResolvedValue({}) },
        batchAdjustment: {
          update: vi.fn().mockResolvedValue({ id: 'adj-001', status: 'APPROVED' }),
        },
      };
      return callback(tx);
    });

    await approveBatchAdjustmentService(baseInput());

    expectLockBeforeAggregate(mockExecuteRaw, mockAggregate);
  });

  it('CARGA_ERRONEA — locks variant_inventory before reading the batch aggregate', async () => {
    mockBatchAdjustmentFindUnique.mockResolvedValue(makeAdjustment(BatchAdjustmentType.CARGA_ERRONEA));

    const mockExecuteRaw = vi.fn().mockResolvedValue(undefined);
    const mockAggregate = vi.fn().mockResolvedValue({ _sum: { quantity: 0 } });

    mockTransaction.mockImplementation(async (callback: (tx: unknown) => unknown) => {
      const tx = {
        $executeRaw: mockExecuteRaw,
        productBatch: {
          update: vi.fn().mockResolvedValue({ id: 'batch-001', quantity: 0 }),
          aggregate: mockAggregate,
        },
        variantInventory: { upsert: vi.fn().mockResolvedValue({}) },
        batchAdjustment: {
          update: vi.fn().mockResolvedValue({ id: 'adj-001', status: 'APPROVED' }),
        },
      };
      return callback(tx);
    });

    await approveBatchAdjustmentService(baseInput());

    expectLockBeforeAggregate(mockExecuteRaw, mockAggregate);
  });

  it('CORRECCION_CANTIDAD — locks variant_inventory before reading the batch aggregate', async () => {
    mockBatchAdjustmentFindUnique.mockResolvedValue(makeAdjustment(BatchAdjustmentType.CORRECCION_CANTIDAD));

    const mockExecuteRaw = vi.fn().mockResolvedValue(undefined);
    const mockAggregate = vi.fn().mockResolvedValue({ _sum: { quantity: 42 } });

    mockTransaction.mockImplementation(async (callback: (tx: unknown) => unknown) => {
      const tx = {
        $executeRaw: mockExecuteRaw,
        productBatch: {
          update: vi.fn().mockResolvedValue({ id: 'batch-001', quantity: 42 }),
          aggregate: mockAggregate,
        },
        variantInventory: { upsert: vi.fn().mockResolvedValue({}) },
        batchAdjustment: {
          update: vi.fn().mockResolvedValue({ id: 'adj-001', status: 'APPROVED' }),
        },
      };
      return callback(tx);
    });

    await approveBatchAdjustmentService(baseInput({ newQuantity: 42 }));

    expectLockBeforeAggregate(mockExecuteRaw, mockAggregate);
  });

  it('CORRECCION_CANTIDAD — rejects approval when no corrected quantity was provided', async () => {
    mockBatchAdjustmentFindUnique.mockResolvedValue(makeAdjustment(BatchAdjustmentType.CORRECCION_CANTIDAD));

    mockTransaction.mockImplementation(async (callback: (tx: unknown) => unknown) => {
      const tx = {
        $executeRaw: vi.fn(),
        productBatch: { update: vi.fn(), aggregate: vi.fn() },
        variantInventory: { upsert: vi.fn() },
        batchAdjustment: { update: vi.fn() },
      };
      return callback(tx);
    });

    await expect(approveBatchAdjustmentService(baseInput({ newQuantity: null }))).rejects.toThrow();
  });

  it('RECLAMO_PROVEEDOR — does not touch VariantInventory at all (no lock, no aggregate)', async () => {
    mockBatchAdjustmentFindUnique.mockResolvedValue(makeAdjustment(BatchAdjustmentType.RECLAMO_PROVEEDOR));

    const mockExecuteRaw = vi.fn().mockResolvedValue(undefined);
    const mockAggregate = vi.fn().mockResolvedValue({ _sum: { quantity: 0 } });
    const mockUpsert = vi.fn().mockResolvedValue({});

    mockTransaction.mockImplementation(async (callback: (tx: unknown) => unknown) => {
      const tx = {
        $executeRaw: mockExecuteRaw,
        productBatch: {
          update: vi.fn().mockResolvedValue({ id: 'batch-001', holdStatus: 'PENDING_CREDIT' }),
          aggregate: mockAggregate,
        },
        variantInventory: { upsert: mockUpsert },
        batchAdjustment: {
          update: vi.fn().mockResolvedValue({ id: 'adj-001', status: 'APPROVED' }),
        },
      };
      return callback(tx);
    });

    await approveBatchAdjustmentService(baseInput());

    expect(mockExecuteRaw).not.toHaveBeenCalled();
    expect(mockAggregate).not.toHaveBeenCalled();
    expect(mockUpsert).not.toHaveBeenCalled();
  });
});
