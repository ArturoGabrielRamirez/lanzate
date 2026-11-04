/**
 * Delivery Pricing Schema Tests — Task Group 1.1
 *
 * Tests the schema additions introduced by the delivery-pricing-storefront spec:
 *   1. Branch.deliveryFreeAbove field — accepts null and a valid Decimal value
 *   2. StoreLegalContent unique constraint on (storeId, docType)
 */
import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import { prisma } from '@/lib/prisma';

const TEST_USER_ID = 'delivery-pricing-schema-user';
const TEST_STORE_ID = 'delivery-pricing-schema-store';

beforeAll(async () => {
    // Clean up any leftovers from a previous run
    await prisma.storeLegalContent.deleteMany({ where: { storeId: TEST_STORE_ID } });
    await prisma.branch.deleteMany({ where: { storeId: TEST_STORE_ID } });
    await prisma.store.deleteMany({ where: { id: TEST_STORE_ID } });
    await prisma.user.deleteMany({ where: { id: TEST_USER_ID } });

    // Seed minimal user + store required by FK constraints
    await prisma.user.create({
        data: {
            id: TEST_USER_ID,
            email: 'delivery-pricing-schema@test.com',
            username: 'deliverypricingschema',
            supabaseId: 'supabase-delivery-pricing-schema',
        },
    });

    await prisma.store.create({
        data: {
            id: TEST_STORE_ID,
            name: 'Delivery Pricing Test Store',
            subdomain: 'delivery-pricing-schema-store',
            ownerId: TEST_USER_ID,
        },
    });
});

afterAll(async () => {
    // Tear down in child-to-parent order
    await prisma.storeLegalContent.deleteMany({ where: { storeId: TEST_STORE_ID } });
    await prisma.branch.deleteMany({ where: { storeId: TEST_STORE_ID } });
    await prisma.store.deleteMany({ where: { id: TEST_STORE_ID } });
    await prisma.user.deleteMany({ where: { id: TEST_USER_ID } });
});

// ── Test 1: Branch.deliveryFreeAbove ──────────────────────────────────────────

describe('Branch.deliveryFreeAbove field', () => {
    it('accepts null for deliveryFreeAbove', async () => {
        const branch = await prisma.branch.create({
            data: {
                name: 'Branch without free threshold',
                storeId: TEST_STORE_ID,
                deliveryFreeAbove: null,
            },
        });

        expect(branch.deliveryFreeAbove).toBeNull();

        await prisma.branch.delete({ where: { id: branch.id } });
    });

    it('accepts a valid Decimal value for deliveryFreeAbove', async () => {
        const branch = await prisma.branch.create({
            data: {
                name: 'Branch with free threshold',
                storeId: TEST_STORE_ID,
                deliveryFreeAbove: 500.00,
            },
        });

        // Prisma returns Decimal objects for Decimal columns — call toNumber() to compare
        expect(branch.deliveryFreeAbove).not.toBeNull();
        expect(branch.deliveryFreeAbove!.toNumber()).toBe(500.00);

        await prisma.branch.delete({ where: { id: branch.id } });
    });
});

// ── Test 2: StoreLegalContent unique constraint ───────────────────────────────

describe('StoreLegalContent unique constraint on (storeId, docType)', () => {
    it('enforces uniqueness — creating a duplicate (storeId, docType) pair throws', async () => {
        // First insert must succeed
        await prisma.storeLegalContent.create({
            data: {
                storeId: TEST_STORE_ID,
                docType: 'SALES_TERMS',
                content: 'Original terms content',
            },
        });

        // Second insert with the same (storeId, docType) must throw a unique-constraint error.
        // Use try/catch instead of .rejects.toThrow() for reliable PrismaPromise handling in bun:test.
        let caughtError: unknown = null;
        try {
            await prisma.storeLegalContent.create({
                data: {
                    storeId: TEST_STORE_ID,
                    docType: 'SALES_TERMS',
                    content: 'Duplicate terms content',
                },
            });
        } catch (err) {
            caughtError = err;
        }

        expect(caughtError).not.toBeNull();
    });
});
