/**
 * Branch Model Tests
 *
 * Verifies the Branch Prisma model and its relationships.
 * (Task 1.1)
 */
import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import { prisma } from '@/lib/prisma';

const TEST_USER_ID = 'branch-model-user-id';
const TEST_STORE_ID = 'branch-model-store-id';

beforeAll(async () => {
    // Clean up
    await prisma.branch.deleteMany({
        where: { storeId: TEST_STORE_ID },
    });
    await prisma.store.deleteMany({ where: { id: TEST_STORE_ID } });
    await prisma.user.deleteMany({ where: { id: TEST_USER_ID } });

    // Setup user and store
    await prisma.user.create({
        data: {
            id: TEST_USER_ID,
            email: 'branch-model@test.com',
            username: 'branchmodeluser',
            supabaseId: 'supabase-branch-model-id',
        },
    });

    await prisma.store.create({
        data: {
            id: TEST_STORE_ID,
            name: 'Branch Model Store',
            subdomain: 'branch-model-store',
            ownerId: TEST_USER_ID,
        },
    });
});

afterAll(async () => {
    // Clean up
    await prisma.branch.deleteMany({
        where: { storeId: TEST_STORE_ID },
    });
    await prisma.store.deleteMany({ where: { id: TEST_STORE_ID } });
    await prisma.user.deleteMany({ where: { id: TEST_USER_ID } });
});

describe('Branch Model', () => {
    it('should create a branch with all localized and details fields', async () => {
        const branch = await prisma.branch.create({
            data: {
                name: 'Main Branch',
                phone: '+123456789',
                email: 'main@store.com',
                address: '123 Main St, City',
                openingHours: {
                    monday: { isOpen: true, openTime: '09:00', closeTime: '18:00' }
                },
                isMain: true,
                storeId: TEST_STORE_ID,
            },
        });

        expect(branch).toBeDefined();
        expect(branch.name).toBe('Main Branch');
        expect(branch.phone).toBe('+123456789');
        expect(branch.isMain).toBe(true);
        expect(branch.openingHours).toBeDefined();
    });

    it('should cascade delete branches when store is deleted', async () => {
        // Create a temp store and branch
        const tempStore = await prisma.store.create({
            data: {
                name: 'Temp Store',
                subdomain: 'temp-branch-delete',
                ownerId: TEST_USER_ID,
            },
        });

        const tempBranch = await prisma.branch.create({
            data: {
                name: 'Temp Branch',
                storeId: tempStore.id,
            },
        });

        // Delete store
        await prisma.store.delete({ where: { id: tempStore.id } });

        // Verify branch is gone
        const deletedBranch = await prisma.branch.findUnique({
            where: { id: tempBranch.id },
        });
        expect(deletedBranch).toBeNull();
    });

    it('should allow multiple branches for the same store', async () => {
        await prisma.branch.create({
            data: {
                name: 'Branch 2',
                isMain: false,
                storeId: TEST_STORE_ID,
            },
        });

        const count = await prisma.branch.count({
            where: { storeId: TEST_STORE_ID },
        });

        expect(count).toBeGreaterThanOrEqual(2);
    });
});
