/**
 * Branch deliveryFreeAbove — Task Group 2 Tests
 *
 * Tests:
 *   1. branchFulfillmentSchema accepts null for deliveryFreeAbove
 *   2. branchFulfillmentSchema rejects a negative value for deliveryFreeAbove
 *   3. Branch upsert persists deliveryFreeAbove and getBranchForEditData returns it
 *      as a JS number (not a Prisma Decimal)
 */
import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import { createBranchData } from '@/features/stores/data';
import { getBranchForEditData } from '@/features/stores/data';
import { branchFulfillmentSchema } from '@/features/stores/schemas/branch.schema';
import { prisma } from '@/lib/prisma';

// ── Database fixtures (shared by test 3 only) ─────────────────────────────────

const TEST_USER_ID = 'branch-free-above-user';
const TEST_STORE_ID = 'branch-free-above-store';

beforeAll(async () => {
    await prisma.branch.deleteMany({ where: { storeId: TEST_STORE_ID } });
    await prisma.store.deleteMany({ where: { id: TEST_STORE_ID } });
    await prisma.user.deleteMany({ where: { id: TEST_USER_ID } });

    await prisma.user.create({
        data: {
            id: TEST_USER_ID,
            email: 'branch-free-above@test.com',
            username: 'branchfreeabove',
            supabaseId: 'supabase-branch-free-above',
        },
    });

    await prisma.store.create({
        data: {
            id: TEST_STORE_ID,
            name: 'Branch Free Above Store',
            subdomain: 'branch-free-above-store',
            ownerId: TEST_USER_ID,
        },
    });
});

afterAll(async () => {
    await prisma.branch.deleteMany({ where: { storeId: TEST_STORE_ID } });
    await prisma.store.deleteMany({ where: { id: TEST_STORE_ID } });
    await prisma.user.deleteMany({ where: { id: TEST_USER_ID } });
});

// ── Test 1: schema accepts null ───────────────────────────────────────────────

describe('branchFulfillmentSchema — deliveryFreeAbove', () => {
    it('accepts null for deliveryFreeAbove', async () => {
        const result = await branchFulfillmentSchema.validate({
            supportsDelivery: true,
            supportsPickup: true,
            deliveryFlatRate: null,
            deliveryFreeAbove: null,
        });

        expect(result.deliveryFreeAbove).toBeNull();
    });

    // ── Test 2: schema rejects negative values ────────────────────────────────

    it('rejects a negative value for deliveryFreeAbove', async () => {
        let caughtError: unknown = null;
        try {
            await branchFulfillmentSchema.validate({
                supportsDelivery: true,
                supportsPickup: true,
                deliveryFlatRate: null,
                deliveryFreeAbove: -1,
            });
        } catch (err) {
            caughtError = err;
        }

        expect(caughtError).not.toBeNull();
    });
});

// ── Test 3: data layer persists deliveryFreeAbove and returns a JS number ─────

describe('Branch data layer — deliveryFreeAbove persistence', () => {
    it('persists deliveryFreeAbove and getBranchForEditData returns it as a JS number', async () => {
        const branch = await createBranchData({
            name: 'Branch with free threshold',
            storeId: TEST_STORE_ID,
            isMain: false,
            email: null,
            phone: null,
            address: null,
            supportsDelivery: true,
            supportsPickup: true,
            deliveryFlatRate: 200,
            deliveryFreeAbove: 500,
        });

        expect(branch.id).toBeDefined();

        const forEdit = await getBranchForEditData(branch.id);

        expect(forEdit).not.toBeNull();
        // deliveryFreeAbove must be a plain JS number, never a Prisma Decimal
        expect(typeof forEdit!.deliveryFreeAbove).toBe('number');
        expect(forEdit!.deliveryFreeAbove).toBe(500);

        await prisma.branch.delete({ where: { id: branch.id } });
    });
});
