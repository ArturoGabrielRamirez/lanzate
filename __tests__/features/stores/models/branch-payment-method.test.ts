/**
 * BranchPaymentMethod Model Tests
 *
 * Verifies the BranchPaymentMethod Prisma model, its fields,
 * unique constraints, and relationship with Branch.
 * (Task 1.1)
 */
import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import { prisma } from '@/lib/prisma';

const TEST_USER_ID = 'bpm-model-user-id';
const TEST_STORE_ID = 'bpm-model-store-id';
const TEST_BRANCH_ID = 'bpm-model-branch-id';

beforeAll(async () => {
  // Clean up in correct order
  await prisma.branchPaymentMethod.deleteMany({
    where: { branchId: TEST_BRANCH_ID },
  });
  await prisma.branch.deleteMany({ where: { id: TEST_BRANCH_ID } });
  await prisma.store.deleteMany({ where: { id: TEST_STORE_ID } });
  await prisma.user.deleteMany({ where: { id: TEST_USER_ID } });

  // Setup user, store, and branch
  await prisma.user.create({
    data: {
      id: TEST_USER_ID,
      email: 'bpm-model@test.com',
      username: 'bpmmodeluser',
      supabaseId: 'supabase-bpm-model-id',
    },
  });

  await prisma.store.create({
    data: {
      id: TEST_STORE_ID,
      name: 'BPM Model Store',
      subdomain: 'bpm-model-store',
      ownerId: TEST_USER_ID,
    },
  });

  await prisma.branch.create({
    data: {
      id: TEST_BRANCH_ID,
      name: 'BPM Test Branch',
      storeId: TEST_STORE_ID,
    },
  });
});

afterAll(async () => {
  await prisma.branchPaymentMethod.deleteMany({
    where: { branchId: TEST_BRANCH_ID },
  });
  await prisma.branch.deleteMany({ where: { id: TEST_BRANCH_ID } });
  await prisma.store.deleteMany({ where: { id: TEST_STORE_ID } });
  await prisma.user.deleteMany({ where: { id: TEST_USER_ID } });
});

describe('BranchPaymentMethod Model', () => {
  it('should create a BranchPaymentMethod with valid fields', async () => {
    const record = await prisma.branchPaymentMethod.create({
      data: {
        branchId: TEST_BRANCH_ID,
        method: 'CASH',
        label: 'Efectivo',
        isEnabled: true,
        surchargeRate: 0.03,
      },
    });

    expect(record).toBeDefined();
    expect(record.branchId).toBe(TEST_BRANCH_ID);
    expect(record.method).toBe('CASH');
    expect(record.label).toBe('Efectivo');
    expect(record.isEnabled).toBe(true);
    expect(Number(record.surchargeRate)).toBe(0.03);
    expect(record.createdAt).toBeInstanceOf(Date);
    expect(record.updatedAt).toBeInstanceOf(Date);
  });

  it('should enforce unique constraint on (branchId, method)', async () => {
    // The CASH record was already created in the previous test
    let error: Error | null = null;

    try {
      await prisma.branchPaymentMethod.create({
        data: {
          branchId: TEST_BRANCH_ID,
          method: 'CASH',
          label: 'Duplicate Cash',
          isEnabled: false,
        },
      });
    } catch (e) {
      error = e as Error;
    }

    expect(error).not.toBeNull();
  });

  it('should return associated BranchPaymentMethods via Branch relation', async () => {
    // Create a second method for the branch
    await prisma.branchPaymentMethod.create({
      data: {
        branchId: TEST_BRANCH_ID,
        method: 'CARD',
        label: 'Tarjeta',
        isEnabled: true,
        surchargeRate: 0.05,
      },
    });

    const branch = await prisma.branch.findUnique({
      where: { id: TEST_BRANCH_ID },
      include: { paymentMethods: true },
    });

    expect(branch).toBeDefined();
    expect(branch!.paymentMethods).toBeDefined();
    expect(branch!.paymentMethods.length).toBeGreaterThanOrEqual(2);

    const methods = branch!.paymentMethods.map((pm) => pm.method);
    expect(methods).toContain('CASH');
    expect(methods).toContain('CARD');
  });
});
