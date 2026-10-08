import { AccountType } from '@prisma/client';
import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { createProductService } from '@/features/products/services/create-product.service';
import { prisma } from '@/lib/prisma';

const testUserIds = {
  free: 'test-product-limit-free-user-id',
  other: 'test-product-limit-other-user-id',
};

beforeAll(async () => {
  await prisma.product.deleteMany({
    where: { store: { ownerId: { in: Object.values(testUserIds) } } },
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
      email: 'productlimit-free@test.com',
      username: 'productlimitfree',
      supabaseId: 'supabase-productlimit-free',
      subscription: { create: { accountType: AccountType.FREE } },
    },
  });

  await prisma.user.create({
    data: {
      id: testUserIds.other,
      email: 'productlimit-other@test.com',
      username: 'productlimitother',
      supabaseId: 'supabase-productlimit-other',
      subscription: { create: { accountType: AccountType.FREE } },
    },
  });
});

afterAll(async () => {
  await prisma.product.deleteMany({
    where: { store: { ownerId: { in: Object.values(testUserIds) } } },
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

describe('Product limits (FREE: 1000 per store, all statuses)', () => {
  it('should prevent creating more than 1000 products for a store on FREE', async () => {
    const store = await prisma.store.create({
      data: {
        name: 'Product Limit Store',
        subdomain: `product-limit-store-${testUserIds.free}`,
        ownerId: testUserIds.free,
      },
    });

    // Seed 1000 products quickly
    await prisma.product.createMany({
      data: Array.from({ length: 1000 }, (_, i) => ({
        name: `Seed Product ${i + 1}`,
        slug: `seed-product-${i + 1}`,
        status: 'DRAFT',
        storeId: store.id,
      })),
    });

    await expect(
      createProductService(
        {
          storeId: store.id,
          basicInfo: {
            name: 'Overflow Product',
            slug: 'overflow-product',
            status: 'DRAFT',
            isDigital: false,
            isFeatured: false,
            isNew: false,
            isOnSale: false,
            allowPromotions: true,
            trackInventory: true,
          },
        },
        testUserIds.free
      )
    ).rejects.toThrow(PRODUCT_ERROR_MESSAGES.PRODUCT_LIMIT_FREE);
  });

  it('should prevent creating a product for a store not owned by the user', async () => {
    const otherStore = await prisma.store.create({
      data: {
        name: 'Other Store',
        subdomain: `product-limit-store-${testUserIds.other}`,
        ownerId: testUserIds.other,
      },
    });

    await expect(
      createProductService(
        {
          storeId: otherStore.id,
          basicInfo: {
            name: 'Invalid Product',
            slug: 'invalid-product',
            status: 'DRAFT',
            isDigital: false,
            isFeatured: false,
            isNew: false,
            isOnSale: false,
            allowPromotions: true,
            trackInventory: true,
          },
        },
        testUserIds.free
      )
    ).rejects.toThrow(PRODUCT_ERROR_MESSAGES.STORE_NOT_FOUND);
  });
});

