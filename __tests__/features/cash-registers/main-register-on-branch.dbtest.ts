/**
 * "Caja principal" on every branch — spec §4.2, etapa 1
 *
 * Every branch gets exactly one active "Caja principal", created in the same
 * transaction as the branch by createStoreService and createBranchService
 * (the only two app code paths that insert a Branch). ensureMainCashRegisterData
 * is the safety net for a branch created by some other path (e.g. the old
 * code before this migration, or a fixture): it must create the register
 * once, and never duplicate it, even under a race (reviews/stage-1-code-review-1.md,
 * "Nota para el tester").
 */

import { AccountType } from '@prisma/client';
import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import { DEFAULT_MAIN_REGISTER_NAME } from '@/features/cash-registers/constants/cash-registers.constants';
import { ensureMainCashRegisterData } from '@/features/cash-registers/data/ensure-main-cash-register.data';
import { createBranchService } from '@/features/stores/services/create-branch.service';
import { createStoreService } from '@/features/stores/services/create-store.service';
import { prisma } from '@/lib/prisma';

const TEST_USER_ID = 'test-cash-registers-main-user-id';
const TEST_STORE_SUBDOMAIN = 'cash-registers-main-test-store';

const branchDefaults = {
  email: null,
  phone: null,
  address: null,
  supportsDelivery: true as const,
  supportsPickup: true as const,
  deliveryFlatRate: null,
  deliveryFreeAbove: null,
};

async function cleanup() {
  await prisma.cashRegister.deleteMany({ where: { store: { ownerId: TEST_USER_ID } } });
  await prisma.branch.deleteMany({ where: { store: { ownerId: TEST_USER_ID } } });
  await prisma.store.deleteMany({ where: { ownerId: TEST_USER_ID } });
  await prisma.user.deleteMany({ where: { id: TEST_USER_ID } });
}

beforeAll(async () => {
  await cleanup();

  await prisma.user.create({
    data: {
      id: TEST_USER_ID,
      email: 'cash-registers-main@test.com',
      username: 'cashregmainuser',
      supabaseId: 'supabase-cash-registers-main',
      subscription: { create: { accountType: AccountType.ENTERPRISE } },
    },
  });
});

afterAll(async () => {
  await cleanup();
});

describe('createStoreService', () => {
  it('creates exactly one active "Caja principal" on the new store\'s main branch', async () => {
    const store = await createStoreService(
      {
        name: 'Cash Registers Main Store',
        description: 'test',
        subdomain: TEST_STORE_SUBDOMAIN,
        email: null,
        phone: null,
        address: null,
        supportsDelivery: true,
        supportsPickup: true,
        deliveryFlatRate: null,
        deliveryFreeAbove: null,
        taxRate: null,
        storefrontEnabled: true,
      },
      TEST_USER_ID,
    );

    const mainBranch = await prisma.branch.findFirstOrThrow({
      where: { storeId: store.id, isMain: true },
    });

    const registers = await prisma.cashRegister.findMany({
      where: { branchId: mainBranch.id, deletedAt: null },
    });

    expect(registers).toHaveLength(1);
    expect(registers[0].name).toBe(DEFAULT_MAIN_REGISTER_NAME);
    expect(registers[0].storeId).toBe(store.id);
  });
});

describe('createBranchService', () => {
  it('creates exactly one active "Caja principal" on a new secondary branch', async () => {
    const store = await prisma.store.findFirstOrThrow({ where: { subdomain: TEST_STORE_SUBDOMAIN } });

    const branch = await createBranchService(
      { name: 'Secondary Branch', storeId: store.id, isMain: false, ...branchDefaults },
      TEST_USER_ID,
      TEST_USER_ID,
    );

    const registers = await prisma.cashRegister.findMany({
      where: { branchId: branch.id, deletedAt: null },
    });

    expect(registers).toHaveLength(1);
    expect(registers[0].name).toBe(DEFAULT_MAIN_REGISTER_NAME);
  });
});

describe('ensureMainCashRegisterData — safety net for a branch created outside the services', () => {
  it('creates the register once for a branch with none', async () => {
    const store = await prisma.store.findFirstOrThrow({ where: { subdomain: TEST_STORE_SUBDOMAIN } });

    // Bypasses createBranchService on purpose — like the legacy branches the
    // safety net exists for (reviews/stage-1-code-review-1.md): no cash
    // register gets created this way.
    const branch = await prisma.branch.create({
      data: { name: 'Legacy Branch', storeId: store.id, isMain: false },
    });

    const noRegistersYet = await prisma.cashRegister.count({ where: { branchId: branch.id, deletedAt: null } });
    expect(noRegistersYet).toBe(0);

    const created = await ensureMainCashRegisterData(store.id, branch.id);
    expect(created).toBe(true);

    const registers = await prisma.cashRegister.findMany({
      where: { branchId: branch.id, deletedAt: null },
    });
    expect(registers).toHaveLength(1);
    expect(registers[0].name).toBe(DEFAULT_MAIN_REGISTER_NAME);
  });

  it('called twice in a row does not duplicate the register', async () => {
    const store = await prisma.store.findFirstOrThrow({ where: { subdomain: TEST_STORE_SUBDOMAIN } });
    const branch = await prisma.branch.create({
      data: { name: 'Legacy Branch Sequential', storeId: store.id, isMain: false },
    });

    const firstCall = await ensureMainCashRegisterData(store.id, branch.id);
    const secondCall = await ensureMainCashRegisterData(store.id, branch.id);

    expect(firstCall).toBe(true);
    expect(secondCall).toBe(false);

    const registers = await prisma.cashRegister.findMany({
      where: { branchId: branch.id, deletedAt: null },
    });
    expect(registers).toHaveLength(1);
  });

  it('called twice in parallel never creates two registers (the advisory lock serializes them)', async () => {
    const store = await prisma.store.findFirstOrThrow({ where: { subdomain: TEST_STORE_SUBDOMAIN } });
    const branch = await prisma.branch.create({
      data: { name: 'Legacy Branch Parallel', storeId: store.id, isMain: false },
    });

    const results = await Promise.allSettled([
      ensureMainCashRegisterData(store.id, branch.id),
      ensureMainCashRegisterData(store.id, branch.id),
    ]);

    // Neither call should throw — the advisory lock makes the second one wait
    // for the first instead of racing it.
    expect(results.every((result) => result.status === 'fulfilled')).toBe(true);
    // Exactly one of the two actually inserted it.
    const createdCount = results.filter(
      (result) => result.status === 'fulfilled' && result.value === true,
    ).length;
    expect(createdCount).toBe(1);

    const registers = await prisma.cashRegister.findMany({
      where: { branchId: branch.id, deletedAt: null },
    });
    expect(registers).toHaveLength(1);
  });

  it('does nothing for an archived branch', async () => {
    const store = await prisma.store.findFirstOrThrow({ where: { subdomain: TEST_STORE_SUBDOMAIN } });
    const branch = await prisma.branch.create({
      data: { name: 'Archived Branch', storeId: store.id, isMain: false, deletedAt: new Date() },
    });

    const created = await ensureMainCashRegisterData(store.id, branch.id);
    expect(created).toBe(false);

    const registers = await prisma.cashRegister.count({ where: { branchId: branch.id, deletedAt: null } });
    expect(registers).toBe(0);
  });
});
