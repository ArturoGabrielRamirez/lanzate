/**
 * Store Data and Service Layer Tests
 *
 * These tests verify the data layer (pure database operations)
 * and service layer (business logic) for store creation work correctly.
 *
 * Tests cover:
 * - Store creation in database with correct fields
 * - Store count queries for users
 * - Store limit enforcement based on account type (the limits come from ACCOUNT_LIMITS, not from numbers here)
 * - User stores retrieval
 */

import { AccountType } from '@prisma/client';
import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import { expectRejection } from '@/__tests__/helpers/expect-rejection';
import {
  createStoreData,
  findUserStoresData,
  countUserStoresData,
  findStoreBySubdomainData,
} from '@/features/stores/data';
import { createStoreService } from '@/features/stores/services';
import { ACCOUNT_LIMITS } from '@/features/subscriptions/config';
import { prisma } from '@/lib/prisma';

const STORE_DEFAULTS = { email: null, phone: null, address: null, supportsDelivery: true as const, supportsPickup: true as const, deliveryFlatRate: null, deliveryFreeAbove: null, taxRate: null, storefrontEnabled: true };

// Test user IDs for different account types
const testUserIds = {
  free: 'test-free-user-id',
  pro: 'test-pro-user-id',
  enterprise: 'test-enterprise-user-id',
  noSubscription: 'test-no-subscription-user-id',
};

// Clean up test data before and after all tests
beforeAll(async () => {
  // Clean up any existing test data
  await prisma.store.deleteMany({
    where: {
      ownerId: {
        in: Object.values(testUserIds),
      },
    },
  });

  await prisma.subscription.deleteMany({
    where: {
      userId: {
        in: Object.values(testUserIds),
      },
    },
  });

  await prisma.user.deleteMany({
    where: {
      id: {
        in: Object.values(testUserIds),
      },
    },
  });

  // Create test users with different subscription types
  await prisma.user.create({
    data: {
      id: testUserIds.free,
      email: 'free@test.com',
      username: 'freeuser',
      supabaseId: 'supabase-free-id',
      subscription: {
        create: {
          accountType: AccountType.FREE,
        },
      },
    },
  });

  await prisma.user.create({
    data: {
      id: testUserIds.pro,
      email: 'pro@test.com',
      username: 'prouser',
      supabaseId: 'supabase-pro-id',
      subscription: {
        create: {
          accountType: AccountType.PRO,
        },
      },
    },
  });

  await prisma.user.create({
    data: {
      id: testUserIds.enterprise,
      email: 'enterprise@test.com',
      username: 'enterpriseuser',
      supabaseId: 'supabase-enterprise-id',
      subscription: {
        create: {
          accountType: AccountType.ENTERPRISE,
        },
      },
    },
  });

  await prisma.user.create({
    data: {
      id: testUserIds.noSubscription,
      email: 'nosub@test.com',
      username: 'nosubuser',
      supabaseId: 'supabase-nosub-id',
    },
  });
});

afterAll(async () => {
  // Clean up test data
  await prisma.store.deleteMany({
    where: {
      ownerId: {
        in: Object.values(testUserIds),
      },
    },
  });

  await prisma.subscription.deleteMany({
    where: {
      userId: {
        in: Object.values(testUserIds),
      },
    },
  });

  await prisma.user.deleteMany({
    where: {
      id: {
        in: Object.values(testUserIds),
      },
    },
  });
});

describe('Data Layer - Store Creation', () => {
  it('should create store in database with correct fields', async () => {
    const storeData = {
      name: 'Test Store',
      description: 'This is a test store',
      subdomain: 'test-store',
    };

    const store = await createStoreData(storeData, testUserIds.free);

    expect(store).toBeDefined();
    expect(store.name).toBe('Test Store');
    expect(store.description).toBe('This is a test store');
    expect(store.subdomain).toBe('test-store');
    expect(store.ownerId).toBe(testUserIds.free);
    expect(store.createdAt).toBeInstanceOf(Date);
    expect(store.updatedAt).toBeInstanceOf(Date);
    expect(store.id).toBeDefined();
  });
});

describe('Data Layer - Store Count and Retrieval', () => {
  beforeAll(async () => {
    // Create test stores for different users
    await prisma.store.create({
      data: {
        name: 'Store 1',
        subdomain: 'store-1',
        ownerId: testUserIds.free,
      },
    });

    await prisma.store.create({
      data: {
        name: 'Store 2',
        subdomain: 'store-2',
        ownerId: testUserIds.pro,
      },
    });

    await prisma.store.create({
      data: {
        name: 'Store 3',
        subdomain: 'store-3',
        ownerId: testUserIds.pro,
      },
    });
  });

  it('should count user stores correctly', async () => {
    const freeUserCount = await countUserStoresData(testUserIds.free);
    const proUserCount = await countUserStoresData(testUserIds.pro);
    const enterpriseUserCount = await countUserStoresData(testUserIds.enterprise);

    expect(freeUserCount).toBe(2); // Created 1 in previous test + 1 here
    expect(proUserCount).toBe(2);
    expect(enterpriseUserCount).toBe(0);
  });

  it('should retrieve all stores for a user', async () => {
    const stores = await findUserStoresData(testUserIds.pro);

    expect(stores).toBeDefined();
    expect(stores.length).toBe(2);
    expect(stores[0].ownerId).toBe(testUserIds.pro);
    expect(stores[1].ownerId).toBe(testUserIds.pro);
  });
});

/** Creates stores through the service (the path the app uses) until the user has `target` of them. */
async function fillStoresUpTo(userId: string, prefix: string, target: number) {
  const existing = await countUserStoresData(userId);
  for (let position = existing + 1; position <= target; position += 1) {
    await createStoreService(
      { ...STORE_DEFAULTS, name: `${prefix} ${position}`, subdomain: `${prefix}-${position}` },
      userId
    );
  }
}

// Each case reads its limit from ACCOUNT_LIMITS, so a change of plan limits never leaves this test stale.
// A user with no subscription counts as FREE. ENTERPRISE has a limit too, and its error key is "exceeded".
const STORE_LIMIT_CASES = [
  { label: 'FREE', userKey: 'free', accountType: AccountType.FREE, error: 'errors.store.limitReached.free' },
  { label: 'PRO', userKey: 'pro', accountType: AccountType.PRO, error: 'errors.store.limitReached.pro' },
  {
    label: 'ENTERPRISE',
    userKey: 'enterprise',
    accountType: AccountType.ENTERPRISE,
    error: 'errors.store.limitReached.exceeded',
  },
  {
    label: 'a user without subscription (counts as FREE)',
    userKey: 'noSubscription',
    accountType: AccountType.FREE,
    error: 'errors.store.limitReached.free',
  },
] as const;

describe('Service Layer - Store Limit Enforcement', () => {
  beforeAll(async () => {
    // The tests above create stores for some of these users: every case starts from none
    await prisma.store.deleteMany({ where: { ownerId: { in: Object.values(testUserIds) } } });
  });

  for (const limitCase of STORE_LIMIT_CASES) {
    it(`${limitCase.label}: creates stores up to its plan limit and refuses the next one`, async () => {
      const userId = testUserIds[limitCase.userKey];
      const limit = ACCOUNT_LIMITS[limitCase.accountType].stores;

      await fillStoresUpTo(userId, `limit-${limitCase.userKey}`, limit);
      expect(await countUserStoresData(userId)).toBe(limit);

      await expectRejection(
        () =>
          createStoreService(
            { ...STORE_DEFAULTS, name: 'Over the limit', subdomain: `limit-${limitCase.userKey}-over` },
            userId
          ),
        limitCase.error
      );

      // The refused store was not created
      expect(await countUserStoresData(userId)).toBe(limit);
    });
  }
});

describe('Data Layer - Find Store by Subdomain', () => {
  it('should find store by subdomain when it exists', async () => {
    // Create a store with a known subdomain
    const testSubdomain = 'findable-store';
    await prisma.store.create({
      data: {
        name: 'Findable Store',
        subdomain: testSubdomain,
        ownerId: testUserIds.free,
      },
    });

    const store = await findStoreBySubdomainData(testSubdomain);

    expect(store).toBeDefined();
    expect(store?.subdomain).toBe(testSubdomain);
    expect(store?.name).toBe('Findable Store');

    // Cleanup
    await prisma.store.delete({ where: { subdomain: testSubdomain } });
  });

  it('should return null when subdomain does not exist', async () => {
    const store = await findStoreBySubdomainData('nonexistent-subdomain-xyz');

    expect(store).toBeNull();
  });

  it('should find store with case-sensitive subdomain match', async () => {
    const testSubdomain = 'case-sensitive-store';
    await prisma.store.create({
      data: {
        name: 'Case Sensitive Store',
        subdomain: testSubdomain,
        ownerId: testUserIds.free,
      },
    });

    // Exact match should work
    const exactMatch = await findStoreBySubdomainData(testSubdomain);
    expect(exactMatch).toBeDefined();
    expect(exactMatch?.subdomain).toBe(testSubdomain);

    // Different case should not match (subdomains are stored lowercase)
    const upperCase = await findStoreBySubdomainData('CASE-SENSITIVE-STORE');
    expect(upperCase).toBeNull();

    // Cleanup
    await prisma.store.delete({ where: { subdomain: testSubdomain } });
  });
});
