import { AccountType } from '@prisma/client';
import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import { createBranchService } from '@/features/stores/services/create-branch.service';
import { createStoreService } from '@/features/stores/services/create-store.service';
import { prisma } from '@/lib/prisma';

const TEST_USER_ID = 'test-service-user-id';
const TEST_STORE_SUBDOMAIN = 'service-test-store';

beforeAll(async () => {
    // Clean up
    await prisma.branch.deleteMany({
        where: { store: { ownerId: TEST_USER_ID } },
    });
    await prisma.store.deleteMany({ where: { ownerId: TEST_USER_ID } });
    await prisma.user.deleteMany({ where: { id: TEST_USER_ID } });

    // Setup user
    await prisma.user.create({
        data: {
            id: TEST_USER_ID,
            email: 'service@test.com',
            username: 'serviceuser',
            supabaseId: 'supabase-service-id',
            subscription: {
                create: { accountType: AccountType.ENTERPRISE },
            },
        },
    });

    // Create a default store for tests that need it
    await createStoreService(
        {
            name: 'Service Test Store',
            description: 'Testing services',
            subdomain: TEST_STORE_SUBDOMAIN,
        },
        TEST_USER_ID
    );
});

afterAll(async () => {
    // Clean up
    await prisma.branch.deleteMany({
        where: { store: { ownerId: TEST_USER_ID } },
    });
    await prisma.store.deleteMany({ where: { ownerId: TEST_USER_ID } });
    await prisma.user.deleteMany({ where: { id: TEST_USER_ID } });
});

describe('createStoreService with Multi-Branch Support', () => {
    it('should have created a store and an initial main branch atomically in beforeAll', async () => {
        const store = await prisma.store.findUnique({
            where: { subdomain: TEST_STORE_SUBDOMAIN },
        });

        expect(store).toBeDefined();
        expect(store?.id).toBeDefined();

        // Verify main branch exists
        const branches = await prisma.branch.findMany({
            where: { storeId: store?.id },
        });

        expect(branches.length).toBe(1);
        expect(branches[0].isMain).toBe(true);
        expect(branches[0].name).toBe('Service Test Store');
    });
});

describe('createBranchService', () => {
    it('should create a secondary branch correctly', async () => {
        // 1. Get existing store
        const store = await prisma.store.findUnique({
            where: { subdomain: TEST_STORE_SUBDOMAIN },
        });

        if (!store) throw new Error('Store not found');

        // 2. Create secondary branch
        const branch = await createBranchService({
            name: 'Secondary Branch',
            storeId: store.id,
            isMain: false,
        }, TEST_USER_ID);

        expect(branch).toBeDefined();
        expect(branch.isMain).toBe(false);
        expect(branch.name).toBe('Secondary Branch');

        const totalBranches = await prisma.branch.count({
            where: { storeId: store.id },
        });
        expect(totalBranches).toBe(2);
    });

    it('should prevent creating a second main branch for the same store', async () => {
        const store = await prisma.store.findUnique({
            where: { subdomain: TEST_STORE_SUBDOMAIN },
        });

        if (!store) throw new Error('Store not found');

        // Attempt to create another main branch
        try {
            await createBranchService({
                name: 'Another Main',
                storeId: store.id,
                isMain: true,
            }, TEST_USER_ID);
            expect(true).toBe(false); // Should not reach here
        } catch (error: unknown) {
            expect((error as Error).message).toBe('errors.branch.mainAlreadyExists');
        }
    });
});
