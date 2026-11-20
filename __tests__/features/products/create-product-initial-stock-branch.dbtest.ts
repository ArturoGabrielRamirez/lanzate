/**
 * Opening stock of a new product goes to the branch the caller names (R-65 / R-66)
 *
 * createFullProductData writes the opening stock to ONE branch: the chosen one, or the main one when none
 * is chosen. The chosen branch has to be an open branch of THIS store, and so does every explicit
 * `inventory` row. These were covered only with mocks (initial-stock-branch-locks.test.ts,
 * assert-branches-open.test.ts); here the rows are really written and read back.
 * Needs the test database (agent-os/test-database.md): `bun run test:db create-product-initial-stock-branch`.
 */

import { AccountType } from '@prisma/client';
import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { createFullProductData } from '@/features/products/data/create-full-product.data';
import type { CreateFullProductInput } from '@/features/products/types/product.types';
import { createBranchService } from '@/features/stores/services/create-branch.service';
import { createStoreService } from '@/features/stores/services/create-store.service';
import { prisma } from '@/lib/prisma';


const TEST_USER_ID = 'test-initial-stock-branch-user-id';
const MAIN_SUBDOMAIN = 'initial-stock-branch-main-store';
const OTHER_SUBDOMAIN = 'initial-stock-branch-other-store';

const storeDefaults = {
  description: 'test',
  email: null,
  phone: null,
  address: null,
  supportsDelivery: true,
  supportsPickup: true,
  deliveryFlatRate: null,
  deliveryFreeAbove: null,
  taxRate: null,
  storefrontEnabled: true,
};

const branchDefaults = {
  email: null,
  phone: null,
  address: null,
  supportsDelivery: true as const,
  supportsPickup: true as const,
  deliveryFlatRate: null,
  deliveryFreeAbove: null,
};

let storeId = '';
let mainBranchId = '';
let secondBranchId = '';
let closedBranchId = '';
let otherStoreBranchId = '';
let counter = 0;

async function cleanup() {
  await prisma.variantInventory.deleteMany({ where: { variant: { store: { ownerId: TEST_USER_ID } } } });
  await prisma.productVariant.deleteMany({ where: { store: { ownerId: TEST_USER_ID } } });
  await prisma.product.deleteMany({ where: { store: { ownerId: TEST_USER_ID } } });
  await prisma.cashRegister.deleteMany({ where: { store: { ownerId: TEST_USER_ID } } });
  await prisma.branch.deleteMany({ where: { store: { ownerId: TEST_USER_ID } } });
  await prisma.store.deleteMany({ where: { ownerId: TEST_USER_ID } });
  await prisma.user.deleteMany({ where: { id: TEST_USER_ID } });
}

function buildInput(overrides: Partial<CreateFullProductInput> & { initialStock?: number | null } = {}): CreateFullProductInput {
  counter += 1;
  const { initialStock, ...rest } = overrides;
  return {
    basicInfo: { name: `Producto ${counter}`, slug: `producto-${counter}`, description: 'test', status: 'ACTIVE' } as CreateFullProductInput['basicInfo'],
    storeId,
    variants: [
      {
        sku: `SKU-${counter}`,
        price: 100,
        ...(initialStock === null ? {} : { initialStock: initialStock ?? 7 }),
      },
    ],
    ...rest,
  };
}

async function stockRows(productId: string) {
  return prisma.variantInventory.findMany({
    where: { variant: { productId } },
    select: { branchId: true, quantity: true },
  });
}

beforeAll(async () => {
  await cleanup();

  await prisma.user.create({
    data: {
      id: TEST_USER_ID,
      email: 'initial-stock-branch@test.com',
      username: 'initialstockbranchuser',
      supabaseId: 'supabase-initial-stock-branch',
      subscription: { create: { accountType: AccountType.ENTERPRISE } },
    },
  });

  const store = await createStoreService({ name: 'Initial Stock Main', subdomain: MAIN_SUBDOMAIN, ...storeDefaults }, TEST_USER_ID);
  storeId = store.id;
  mainBranchId = (await prisma.branch.findFirstOrThrow({ where: { storeId, isMain: true } })).id;

  secondBranchId = (
    await createBranchService({ name: 'Second', storeId, isMain: false, ...branchDefaults }, TEST_USER_ID, TEST_USER_ID)
  ).id;

  // A closed branch is a soft-deleted one
  closedBranchId = (
    await createBranchService({ name: 'Closed', storeId, isMain: false, ...branchDefaults }, TEST_USER_ID, TEST_USER_ID)
  ).id;
  await prisma.branch.update({ where: { id: closedBranchId }, data: { deletedAt: new Date() } });

  const otherStore = await createStoreService({ name: 'Initial Stock Other', subdomain: OTHER_SUBDOMAIN, ...storeDefaults }, TEST_USER_ID);
  otherStoreBranchId = (await prisma.branch.findFirstOrThrow({ where: { storeId: otherStore.id, isMain: true } })).id;
});

afterAll(async () => {
  await cleanup();
});

describe('createFullProductData: where the opening stock goes', () => {
  it('writes it to the main branch when no branch is chosen', async () => {
    const product = await createFullProductData(buildInput());
    expect(await stockRows(product.id)).toEqual([{ branchId: mainBranchId, quantity: 7 }]);
  });

  it('writes it to the chosen branch and only there', async () => {
    const product = await createFullProductData(buildInput({ initialStockBranchId: secondBranchId }));
    expect(await stockRows(product.id)).toEqual([{ branchId: secondBranchId, quantity: 7 }]);
  });

  it('writes no stock row when the variant has no opening stock', async () => {
    const product = await createFullProductData(buildInput({ initialStock: null, initialStockBranchId: secondBranchId }));
    expect(await stockRows(product.id)).toEqual([]);
  });

  it('refuses a chosen branch that is closed, and creates nothing', async () => {
    const input = buildInput({ initialStockBranchId: closedBranchId });
    await expect(createFullProductData(input)).rejects.toThrow(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
    expect(await prisma.product.count({ where: { storeId, slug: input.basicInfo.slug } })).toBe(0);
  });

  it('refuses a chosen branch that belongs to another store, and creates nothing', async () => {
    const input = buildInput({ initialStockBranchId: otherStoreBranchId });
    await expect(createFullProductData(input)).rejects.toThrow(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
    expect(await prisma.product.count({ where: { storeId, slug: input.basicInfo.slug } })).toBe(0);
  });
});

describe('createFullProductData: explicit stock rows (R-66, finding B)', () => {
  it('writes rows for open branches of the store', async () => {
    const input = buildInput({ initialStock: null });
    const sku = input.variants?.[0].sku as string;
    input.inventory = [
      { variantSku: sku, branchId: mainBranchId, quantity: 3 },
      { variantSku: sku, branchId: secondBranchId, quantity: 4 },
    ];
    const product = await createFullProductData(input);
    const rows = await stockRows(product.id);
    expect(rows).toHaveLength(2);
    expect(rows).toContainEqual({ branchId: mainBranchId, quantity: 3 });
    expect(rows).toContainEqual({ branchId: secondBranchId, quantity: 4 });
  });

  it('refuses a row for a closed branch, and creates nothing', async () => {
    const input = buildInput({ initialStock: null });
    input.inventory = [{ variantSku: input.variants?.[0].sku as string, branchId: closedBranchId, quantity: 5 }];
    await expect(createFullProductData(input)).rejects.toThrow(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
    expect(await prisma.product.count({ where: { storeId, slug: input.basicInfo.slug } })).toBe(0);
  });

  it('refuses a row for another store\'s branch, and creates nothing', async () => {
    const input = buildInput({ initialStock: null });
    input.inventory = [{ variantSku: input.variants?.[0].sku as string, branchId: otherStoreBranchId, quantity: 5 }];
    await expect(createFullProductData(input)).rejects.toThrow(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
    expect(await prisma.product.count({ where: { storeId, slug: input.basicInfo.slug } })).toBe(0);
  });
});

describe('createFullProductData: store without an open main branch (D11, as it behaves today)', () => {
  it('creates the product without stock', async () => {
    await prisma.branch.update({ where: { id: mainBranchId }, data: { deletedAt: new Date() } });
    try {
      const product = await createFullProductData(buildInput());
      expect(await stockRows(product.id)).toEqual([]);
      expect(await prisma.product.count({ where: { id: product.id } })).toBe(1);
    } finally {
      await prisma.branch.update({ where: { id: mainBranchId }, data: { deletedAt: null } });
    }
  });
});
