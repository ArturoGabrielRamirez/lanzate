import { AccountType } from '@prisma/client';
import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import { createBranchService } from '@/features/stores/services/create-branch.service';
import { prisma } from '@/lib/prisma';

const testUserIds = {
  free: 'test-branch-limit-free-user-id',
  other: 'test-branch-limit-other-user-id',
};

beforeAll(async () => {
  await prisma.branch.deleteMany({
    where: {
      store: { ownerId: { in: Object.values(testUserIds) } },
    },
  });
  await prisma.store.deleteMany({
    where: { ownerId: { in: Object.values(testUserIds) } },
  });
  await prisma.subscription.deleteMany({
    where: { userId: { in: Object.values(testUserIds) } },
  });
  await prisma.user.deleteMany({
    where: { id: { in: Object.values(testUserIds) } },
  });

  await prisma.user.create({
    data: {
      id: testUserIds.free,
      email: 'branchlimit-free@test.com',
      username: 'branchlimitfree',
      supabaseId: 'supabase-branchlimit-free',
      subscription: { create: { accountType: AccountType.FREE } },
    },
  });

  await prisma.user.create({
    data: {
      id: testUserIds.other,
      email: 'branchlimit-other@test.com',
      username: 'branchlimitother',
      supabaseId: 'supabase-branchlimit-other',
      subscription: { create: { accountType: AccountType.FREE } },
    },
  });
});

afterAll(async () => {
  await prisma.branch.deleteMany({
    where: {
      store: { ownerId: { in: Object.values(testUserIds) } },
    },
  });
  await prisma.store.deleteMany({
    where: { ownerId: { in: Object.values(testUserIds) } },
  });
  await prisma.subscription.deleteMany({
    where: { userId: { in: Object.values(testUserIds) } },
  });
  await prisma.user.deleteMany({
    where: { id: { in: Object.values(testUserIds) } },
  });
});

describe('Branch limits (FREE: 3 per store, including main)', () => {
  it('should allow up to 2 additional branches beyond main', async () => {
    const store = await prisma.store.create({
      data: {
        name: 'Branch Limit Store',
        subdomain: `branch-limit-store-${testUserIds.free}`,
        ownerId: testUserIds.free,
      },
    });

    await prisma.branch.create({
      data: {
        name: 'Main Branch',
        storeId: store.id,
        isMain: true,
      },
    });

    const branchDefaults = { email: null, phone: null, address: null, supportsDelivery: true, supportsPickup: true, deliveryFlatRate: null, deliveryFreeAbove: null };

    await createBranchService(
      { name: 'Branch 2', storeId: store.id, isMain: false, ...branchDefaults },
      testUserIds.free,
      testUserIds.free
    );

    await createBranchService(
      { name: 'Branch 3', storeId: store.id, isMain: false, ...branchDefaults },
      testUserIds.free,
      testUserIds.free
    );

    const count = await prisma.branch.count({ where: { storeId: store.id } });
    expect(count).toBe(3);

    await expect(
      createBranchService(
        { name: 'Branch 4', storeId: store.id, isMain: false, ...branchDefaults },
        testUserIds.free,
        testUserIds.free
      )
    ).rejects.toThrow('errors.branch.limitReached.free');
  });

  it('should prevent creating a branch for a store not owned by the user', async () => {
    const otherStore = await prisma.store.create({
      data: {
        name: 'Other Store',
        subdomain: `branch-limit-store-${testUserIds.other}`,
        ownerId: testUserIds.other,
      },
    });

    const branchDefaults2 = { email: null, phone: null, address: null, supportsDelivery: true, supportsPickup: true, deliveryFlatRate: null, deliveryFreeAbove: null };

    await expect(
      createBranchService(
        { name: 'Invalid Branch', storeId: otherStore.id, isMain: false, ...branchDefaults2 },
        testUserIds.free,
        testUserIds.free
      )
    ).rejects.toThrow('errors.store.notFound');
  });
});
