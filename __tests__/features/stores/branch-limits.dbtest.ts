import { AccountType } from '@prisma/client';
import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import { expectRejection } from '@/__tests__/helpers/expect-rejection';
import { createBranchService } from '@/features/stores/services/create-branch.service';
import { ACCOUNT_LIMITS } from '@/features/subscriptions/config';
import { prisma } from '@/lib/prisma';

const testUserIds = {
  free: 'test-branch-limit-free-user-id',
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

// The limit comes from the plan config, so a change of plan limits never leaves this test stale
const FREE_BRANCH_LIMIT = ACCOUNT_LIMITS.FREE.branchesPerStore;

describe(`Branch limits (FREE: ${FREE_BRANCH_LIMIT} per store, including main)`, () => {
  it('should allow branches up to the limit and refuse the next one', async () => {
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

    // The main branch counts: the others go up to the limit
    for (let position = 2; position <= FREE_BRANCH_LIMIT; position += 1) {
      await createBranchService(
        { name: `Branch ${position}`, storeId: store.id, isMain: false, ...branchDefaults },
        testUserIds.free,
        testUserIds.free
      );
    }

    const count = await prisma.branch.count({ where: { storeId: store.id } });
    expect(count).toBe(FREE_BRANCH_LIMIT);

    await expectRejection(
      () =>
        createBranchService(
          { name: 'One too many', storeId: store.id, isMain: false, ...branchDefaults },
          testUserIds.free,
          testUserIds.free
        ),
      'errors.branch.limitReached.free'
    );

    // The refused branch was not created
    expect(await prisma.branch.count({ where: { storeId: store.id } })).toBe(FREE_BRANCH_LIMIT);
  });

  // "A branch for a store the user does not own is refused" used to be asserted here, at the service. That check
  // moved to the action: createBranchAction calls requireStoreAccessForAction(storeId, userId, 'can_manage_branches')
  // and gives the service the store's owner, whose plan sets the limit. The service trusts its caller.
});
