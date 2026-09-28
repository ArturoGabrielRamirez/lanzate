/**
 * AI Assistant — Write Tools Tests
 *
 * These tests verify the critical paths of the AI write tool data functions:
 * - `createProductFromAiData` creates a product with the correct storeId association
 * - `updateProductFromAiData` throws an error when the product belongs to a different
 *   store (store authorization check)
 * - `updateProductFromAiData` applies only the specified fields (partial update)
 *
 * The data functions are tested directly rather than through the full tool execute
 * to keep the tests focused and avoid needing to mock Next.js server-only APIs
 * (revalidatePath). The tool execute functions are thin wrappers that call these
 * data functions with try/catch, so correctness of the data layer is the
 * critical path.
 *
 * Each test uses isolated data and cleans up after itself via beforeAll/afterAll.
 */

import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import { createProductFromAiData } from '@/features/ai-assistant/data/create-product-from-ai.data';
import { updateProductFromAiData } from '@/features/ai-assistant/data/update-product-from-ai.data';
import { prisma } from '@/lib/prisma';

// Unique identifiers to prevent conflicts with other test runs
const TEST_EMAIL = 'ai-write-tools-test@example.com';
const TEST_SUPABASE_ID = 'ai-write-tools-test-supabase-001';
const TEST_SUBDOMAIN_A = 'ai-write-tools-store-a-001';
const TEST_SUBDOMAIN_B = 'ai-write-tools-store-b-001';

let testUserId: string;
let testStoreAId: string;
let testStoreBId: string;
let testBranchId: string;

beforeAll(async () => {
  // Clean up any leftover test data from previous runs
  await prisma.store.deleteMany({ where: { subdomain: { in: [TEST_SUBDOMAIN_A, TEST_SUBDOMAIN_B] } } });
  await prisma.user.deleteMany({ where: { email: TEST_EMAIL } });

  // Create a test user
  const user = await prisma.user.create({
    data: {
      email: TEST_EMAIL,
      username: 'ai-write-tools-test-user',
      supabaseId: TEST_SUPABASE_ID,
    },
  });
  testUserId = user.id;

  // Create two test stores so we can verify cross-store authorization checks
  const storeA = await prisma.store.create({
    data: {
      name: 'AI Write Tools Store A',
      subdomain: TEST_SUBDOMAIN_A,
      ownerId: testUserId,
    },
  });
  testStoreAId = storeA.id;

  const storeB = await prisma.store.create({
    data: {
      name: 'AI Write Tools Store B',
      subdomain: TEST_SUBDOMAIN_B,
      ownerId: testUserId,
    },
  });
  testStoreBId = storeB.id;

  // Create a branch for Store A so inventory can be created during product creation
  const branch = await prisma.branch.create({
    data: {
      name: 'Main Branch A',
      storeId: testStoreAId,
      isMain: true,
    },
  });
  testBranchId = branch.id;
});

afterAll(async () => {
  // Clean up in dependency order (products cascade from store; store cascades from user)
  await prisma.store.deleteMany({ where: { id: { in: [testStoreAId, testStoreBId] } } });
  await prisma.user.deleteMany({ where: { id: testUserId } });
});

// ---------------------------------------------------------------------------
// createProductFromAiData tests
// ---------------------------------------------------------------------------

describe('createProductFromAiData', () => {
  it('should create a product with the correct storeId association', async () => {
    const result = await createProductFromAiData({
      storeId: testStoreAId,
      name: 'Remera de algodón',
      price: 4500,
      stock: 10,
      category: 'Ropa',
      description: 'Remera de algodón suave ideal para el verano.',
    });

    // Verify the returned object has the correct shape
    expect(result.id).toBeTruthy();
    expect(result.name).toBe('Remera de algodón');
    expect(result.price).toBe(4500);
    expect(result.stock).toBe(10);
    expect(result.category).toBe('Ropa');

    // Verify the product was persisted with the correct storeId
    const persisted = await prisma.product.findUnique({
      where: { id: result.id },
    });

    expect(persisted).not.toBeNull();
    expect(persisted!.storeId).toBe(testStoreAId);
    expect(persisted!.name).toBe('Remera de algodón');
    expect(persisted!.status).toBe('ACTIVE');
    expect(persisted!.brand).toBe('Ropa');
  });

  it('should create a product without inventory when the store has no branches', async () => {
    // Store B has no branches — inventory creation should be skipped gracefully
    const result = await createProductFromAiData({
      storeId: testStoreBId,
      name: 'Zapatillas deportivas',
      price: 25000,
      stock: 5,
    });

    expect(result.id).toBeTruthy();
    expect(result.name).toBe('Zapatillas deportivas');
    expect(result.price).toBe(25000);
    // stock should be 0 when no branch is available (inventory skipped)
    expect(result.stock).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// updateProductFromAiData tests
// ---------------------------------------------------------------------------

describe('updateProductFromAiData', () => {
  it('should throw an error when the product belongs to a different store', async () => {
    // Create a product in Store A
    const product = await createProductFromAiData({
      storeId: testStoreAId,
      name: 'Camiseta polo',
      price: 8000,
      stock: 3,
    });

    // Attempt to edit it using Store B's storeId — should throw
    let caughtError: unknown;
    try {
      await updateProductFromAiData({
        storeId: testStoreBId,        // wrong store
        productId: product.id,
        name: 'Camiseta polo editada',
      });
    } catch (err) {
      caughtError = err;
    }

    expect(caughtError).toBeDefined();
    expect(caughtError instanceof Error).toBe(true);
    expect((caughtError as Error).message).toContain(product.id);
  });

  it('should apply partial updates and leave unspecified fields unchanged', async () => {
    // Create a product with known initial state
    const product = await createProductFromAiData({
      storeId: testStoreAId,
      name: 'Mochila escolar',
      price: 12000,
      stock: 7,
      category: 'Accesorios',
      description: 'Mochila resistente para uso diario.',
    });

    // Update only the price — name, category, description should remain unchanged
    const updated = await updateProductFromAiData({
      storeId: testStoreAId,
      productId: product.id,
      price: 15000,
    });

    expect(updated.name).toBe('Mochila escolar');       // unchanged
    expect(updated.price).toBe(15000);                  // updated
    expect(updated.stock).toBe(7);                      // unchanged
    expect(updated.category).toBe('Accesorios');        // unchanged

    // Verify the price change was persisted in the variant
    const persistedVariant = await prisma.productVariant.findFirst({
      where: { productId: product.id },
    });
    expect(Number(persistedVariant!.price)).toBe(15000);
  });
});
