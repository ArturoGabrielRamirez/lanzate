import { AccountType } from '@prisma/client';
import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import { createBranchService } from '@/features/stores/services/create-branch.service';
import { createStoreService } from '@/features/stores/services/create-store.service';
import { setMainBranchService } from '@/features/stores/services/set-main-branch.service';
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

describe('setMainBranchService — docs/branch-create.md #64', () => {
    it('promotes a branch to main and demotes the previous one, leaving exactly one main', async () => {
        const store = await prisma.store.findUnique({ where: { subdomain: TEST_STORE_SUBDOMAIN } });
        if (!store) throw new Error('Store not found');

        const secondary = await prisma.branch.findFirstOrThrow({
            where: { storeId: store.id, name: 'Secondary Branch' },
        });

        await setMainBranchService(secondary.id, store.id);

        const mains = await prisma.branch.findMany({
            where: { storeId: store.id, isMain: true },
        });
        expect(mains).toHaveLength(1);
        expect(mains[0].id).toBe(secondary.id);
    });

    it('serializes two concurrent promotions for the same store — never leaves two mains', async () => {
        const store = await prisma.store.findUnique({ where: { subdomain: TEST_STORE_SUBDOMAIN } });
        if (!store) throw new Error('Store not found');

        // 'Secondary Branch' is main after the previous test — add a third
        // candidate so two concurrent calls promote two DIFFERENT branches,
        // reproducing the race described in #64 (not just two calls racing
        // to promote the same one).
        const third = await prisma.branch.create({
            data: { name: 'Third Branch', storeId: store.id, isMain: false },
        });
        const secondary = await prisma.branch.findFirstOrThrow({
            where: { storeId: store.id, name: 'Secondary Branch' },
        });

        await Promise.all([
            setMainBranchService(secondary.id, store.id),
            setMainBranchService(third.id, store.id),
        ]);

        const mains = await prisma.branch.findMany({
            where: { storeId: store.id, isMain: true },
        });
        expect(mains).toHaveLength(1);
    });

    it('the partial unique index backstops the invariant at the DB level even without going through the service', async () => {
        const store = await prisma.store.findUnique({ where: { subdomain: TEST_STORE_SUBDOMAIN } });
        if (!store) throw new Error('Store not found');

        const branches = await prisma.branch.findMany({ where: { storeId: store.id } });
        const currentMain = branches.find((b) => b.isMain);
        const other = branches.find((b) => !b.isMain);
        if (!currentMain || !other) throw new Error('Expected one main and one non-main branch');

        // Bypass the service entirely — a raw UPDATE trying to create a
        // second main for the same store must be rejected by the DB itself.
        let rejected = false;
        try {
            await prisma.branch.update({ where: { id: other.id }, data: { isMain: true } });
        } catch {
            rejected = true;
        }
        expect(rejected).toBe(true);

        // The attempted (and rejected) write must not have changed anything.
        const mains = await prisma.branch.findMany({ where: { storeId: store.id, isMain: true } });
        expect(mains).toHaveLength(1);
        expect(mains[0].id).toBe(currentMain.id);
    });
});
