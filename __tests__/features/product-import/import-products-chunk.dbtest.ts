/**
 * importProductsChunkService (R-17, server)
 *
 * Creates the products of an import chunk through createProductService, against the test database:
 * DRAFT status, opening stock at the chosen branch only, variants linked to their option values, a SKU that
 * already exists skipped without stopping the rest, the plan limit reached in the middle of a chunk, and a
 * closed branch refused before anything is created.
 * Needs the test database (agent-os/test-database.md): `bun run test:db import-products-chunk`.
 */

import { AccountType } from '@prisma/client';
import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import { importProductsChunkService } from '@/features/product-import/services/import-products-chunk.service';
import type { ImportDraftProduct, ImportDraftVariant } from '@/features/product-import/types/product-import.types';
import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { createBranchService } from '@/features/stores/services/create-branch.service';
import { createStoreService } from '@/features/stores/services/create-store.service';
import { prisma } from '@/lib/prisma';


const USERS = { pro: 'test-import-chunk-pro-user-id', free: 'test-import-chunk-free-user-id' };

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

let proStoreId = '';
let mainBranchId = '';
let secondBranchId = '';
let closedBranchId = '';
let freeStoreId = '';
let freeBranchId = '';
let counter = 0;

async function cleanup() {
  const ownerIds = Object.values(USERS);
  await prisma.variantInventory.deleteMany({ where: { variant: { store: { ownerId: { in: ownerIds } } } } });
  await prisma.variantAttributeValue.deleteMany({ where: { variant: { store: { ownerId: { in: ownerIds } } } } });
  await prisma.productVariant.deleteMany({ where: { store: { ownerId: { in: ownerIds } } } });
  await prisma.productAttribute.deleteMany({ where: { product: { store: { ownerId: { in: ownerIds } } } } });
  await prisma.product.deleteMany({ where: { store: { ownerId: { in: ownerIds } } } });
  await prisma.storeAttributeDefinition.deleteMany({ where: { store: { ownerId: { in: ownerIds } } } });
  await prisma.cashRegister.deleteMany({ where: { store: { ownerId: { in: ownerIds } } } });
  await prisma.branch.deleteMany({ where: { store: { ownerId: { in: ownerIds } } } });
  await prisma.store.deleteMany({ where: { ownerId: { in: ownerIds } } });
  await prisma.subscription.deleteMany({ where: { userId: { in: ownerIds } } });
  await prisma.user.deleteMany({ where: { id: { in: ownerIds } } });
}

const variant = (overrides: Partial<ImportDraftVariant> = {}): ImportDraftVariant => {
  counter += 1;
  return {
    rowNumber: counter + 1,
    sku: `IMP-${counter}`,
    skuGenerated: false,
    unlimitedStock: false,
    price: 100,
    cost: null,
    barcode: null,
    stock: 6,
    optionValues: [],
    weight: null,
    width: null,
    height: null,
    depth: null,
    ...overrides,
  };
};

const product = (name: string, variants: ImportDraftVariant[] = [variant()], optionNames: string[] = []): ImportDraftProduct => ({
  name,
  slug: name.toLowerCase().replace(/\s+/g, '-') + `-${counter}`,
  description: null,
  brand: null,
  optionNames,
  variants,
});

async function createUser(id: string, accountType: AccountType) {
  await prisma.user.create({
    data: {
      id,
      email: `${id}@test.com`,
      username: id.replace(/-/g, '').slice(0, 30),
      supabaseId: `supabase-${id}`,
      subscription: { create: { accountType } },
    },
  });
}

beforeAll(async () => {
  await cleanup();
  await createUser(USERS.pro, AccountType.PRO);
  await createUser(USERS.free, AccountType.FREE);

  const proStore = await createStoreService({ name: 'Import Chunk Pro', subdomain: 'import-chunk-pro-store', ...storeDefaults }, USERS.pro);
  proStoreId = proStore.id;
  mainBranchId = (await prisma.branch.findFirstOrThrow({ where: { storeId: proStoreId, isMain: true } })).id;
  secondBranchId = (await createBranchService({ name: 'Second', storeId: proStoreId, isMain: false, ...branchDefaults }, USERS.pro, USERS.pro)).id;
  closedBranchId = (await createBranchService({ name: 'Closed', storeId: proStoreId, isMain: false, ...branchDefaults }, USERS.pro, USERS.pro)).id;
  await prisma.branch.update({ where: { id: closedBranchId }, data: { deletedAt: new Date() } });

  const freeStore = await createStoreService({ name: 'Import Chunk Free', subdomain: 'import-chunk-free-store', ...storeDefaults }, USERS.free);
  freeStoreId = freeStore.id;
  freeBranchId = (await prisma.branch.findFirstOrThrow({ where: { storeId: freeStoreId, isMain: true } })).id;
});

afterAll(async () => {
  await cleanup();
});

describe('importProductsChunkService: creation', () => {
  it('creates DRAFT products with the stock at the chosen branch and nowhere else', async () => {
    const { outcomes } = await importProductsChunkService(
      { storeId: proStoreId, stockBranchId: secondBranchId, products: [product('Gorra Lisa'), product('Taza Blanca')] },
      USERS.pro
    );

    expect(outcomes.map((outcome) => outcome.status)).toEqual(['created', 'created'])
    for (const outcome of outcomes) {
      if (outcome.status !== 'created') continue;
      const created = await prisma.product.findUniqueOrThrow({ where: { id: outcome.productId } });
      expect(created.status).toBe('DRAFT');
      const stock = await prisma.variantInventory.findMany({ where: { variant: { productId: outcome.productId } } });
      expect(stock.map((row) => [row.branchId, row.quantity])).toEqual([[secondBranchId, 6]]);
    }
  });

  it('creates a product with options: attributes, values and variants linked', async () => {
    const draft = product(
      'Remera',
      [
        variant({ sku: 'REM-AZ-S', optionValues: ['Azul', 'S'] }),
        variant({ sku: 'REM-AZ-M', optionValues: ['azul', 'M'] }),
        variant({ sku: 'REM-RO-S', optionValues: ['Rojo', 'S'] }),
      ],
      ['Color', 'Talle']
    );
    const { outcomes } = await importProductsChunkService({ storeId: proStoreId, stockBranchId: mainBranchId, products: [draft] }, USERS.pro);
    expect(outcomes[0].status).toBe('created');
    if (outcomes[0].status !== 'created') return;

    const created = await prisma.product.findUniqueOrThrow({
      where: { id: outcomes[0].productId },
      include: { attributes: { include: { values: true } }, variants: { include: { attributeValues: true } } },
    });
    expect(created.attributes.map((attribute) => attribute.name).sort()).toEqual(['Color', 'Talle']);
    const color = created.attributes.find((attribute) => attribute.name === 'Color');
    expect(color?.values.map((value) => value.value).sort()).toEqual(['Azul', 'Rojo']);
    expect(created.variants).toHaveLength(3);
    expect(created.variants.every((v) => v.attributeValues.length === 2)).toBe(true);
  });

  it('creates an unlimited variant with tracking off and no stock row, next to one with units', async () => {
    const unlimited = variant({ sku: 'UNL-001', unlimitedStock: true, stock: 0 });
    const counted = variant({ sku: 'CNT-001', stock: 4 });
    const { outcomes } = await importProductsChunkService(
      { storeId: proStoreId, stockBranchId: mainBranchId, products: [product('Ilimitado', [unlimited]), product('Contado', [counted])] },
      USERS.pro
    );
    expect(outcomes.map((outcome) => outcome.status)).toEqual(['created', 'created']);
    if (outcomes[0].status !== 'created' || outcomes[1].status !== 'created') return;

    const unlimitedVariant = await prisma.productVariant.findFirstOrThrow({ where: { productId: outcomes[0].productId } });
    expect(unlimitedVariant.trackInventory).toBe(false);
    expect(await prisma.variantInventory.count({ where: { variantId: unlimitedVariant.id } })).toBe(0);

    const countedVariant = await prisma.productVariant.findFirstOrThrow({ where: { productId: outcomes[1].productId } });
    expect(countedVariant.trackInventory).toBe(true);
    const rows = await prisma.variantInventory.findMany({ where: { variantId: countedVariant.id } });
    expect(rows.map((row) => [row.branchId, row.quantity])).toEqual([[mainBranchId, 4]]);
  });

  it('skips a product whose SKU the store already has and still creates the rest', async () => {
    const taken = variant({ sku: 'DUP-SKU' });
    await importProductsChunkService({ storeId: proStoreId, stockBranchId: mainBranchId, products: [product('Primero', [taken])] }, USERS.pro);

    const { outcomes } = await importProductsChunkService(
      {
        storeId: proStoreId,
        stockBranchId: mainBranchId,
        products: [product('Repetido', [variant({ sku: 'DUP-SKU' })]), product('Nuevo')],
      },
      USERS.pro
    );
    expect(outcomes[0]).toEqual({ index: 0, status: 'skipped', code: 'SKU_EXISTS' });
    expect(outcomes[1].status).toBe('created');
    expect(await prisma.product.count({ where: { storeId: proStoreId, name: 'Repetido' } })).toBe(0);
  });

  it('reports a product that fails validation and creates the rest', async () => {
    const { outcomes } = await importProductsChunkService(
      {
        storeId: proStoreId,
        stockBranchId: mainBranchId,
        products: [product('Sin precio', [variant({ price: 0 })]), product('Con precio')],
      },
      USERS.pro
    );
    expect(outcomes[0]).toEqual({ index: 0, status: 'failed', code: 'INVALID' });
    expect(outcomes[1].status).toBe('created');
  });
});

describe('importProductsChunkService: branch', () => {
  it('refuses a closed branch and creates nothing', async () => {
    const draft = product('Nada');
    await expect(
      importProductsChunkService({ storeId: proStoreId, stockBranchId: closedBranchId, products: [draft] }, USERS.pro)
    ).rejects.toThrow(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
    expect(await prisma.product.count({ where: { storeId: proStoreId, name: 'Nada' } })).toBe(0);
  });

  it("refuses another store's branch", async () => {
    await expect(
      importProductsChunkService({ storeId: proStoreId, stockBranchId: freeBranchId, products: [product('Ajena')] }, USERS.pro)
    ).rejects.toThrow(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
  });
});

describe('importProductsChunkService: plan limit', () => {
  it('creates up to the limit and reports the rest as PLAN_LIMIT without trying', async () => {
    // FREE allows 50 products per store: 48 already there leaves room for 2 of the 4 sent
    await prisma.product.createMany({
      data: Array.from({ length: 48 }, (_, i) => ({ name: `Existente ${i}`, slug: `existente-${i}`, storeId: freeStoreId })),
    });

    const { outcomes } = await importProductsChunkService(
      {
        storeId: freeStoreId,
        stockBranchId: freeBranchId,
        products: [product('Uno'), product('Dos'), product('Tres'), product('Cuatro')],
      },
      USERS.free
    );

    expect(outcomes.map((outcome) => outcome.status)).toEqual(['created', 'created', 'skipped', 'skipped']);
    expect(outcomes.slice(2)).toEqual([
      { index: 2, status: 'skipped', code: 'PLAN_LIMIT' },
      { index: 3, status: 'skipped', code: 'PLAN_LIMIT' },
    ]);
    expect(await prisma.product.count({ where: { storeId: freeStoreId } })).toBe(50);
  });
});
