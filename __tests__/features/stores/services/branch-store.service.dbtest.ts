import { AccountType } from '@prisma/client';
import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import { createBranchService } from '@/features/stores/services/create-branch.service';
import { createStoreService } from '@/features/stores/services/create-store.service';
import { setMainBranchService } from '@/features/stores/services/set-main-branch.service';
import { updateBranchService } from '@/features/stores/services/update-branch.service';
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
            email: null,
            phone: null,
            address: null,
            supportsDelivery: true,
            supportsPickup: true,
            deliveryFlatRate: null,
            deliveryFreeAbove: null,
            taxRate: null,
            storefrontEnabled: true,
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
        const branchDefaults = { email: null, phone: null, address: null, supportsDelivery: true as const, supportsPickup: true as const, deliveryFlatRate: null, deliveryFreeAbove: null };
        const branch = await createBranchService({
            name: 'Secondary Branch',
            storeId: store.id,
            isMain: false,
            ...branchDefaults,
        }, TEST_USER_ID, TEST_USER_ID);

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
            const branchDefaults2 = { email: null, phone: null, address: null, supportsDelivery: true as const, supportsPickup: true as const, deliveryFlatRate: null, deliveryFreeAbove: null };
            await createBranchService({
                name: 'Another Main',
                storeId: store.id,
                isMain: true,
                ...branchDefaults2,
            }, TEST_USER_ID, TEST_USER_ID);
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

describe('branch name uniqueness per store — docs/branch-create.md #70', () => {
    const TEST_USER_ID_2 = 'test-service-user-id-branch-names';
    const TEST_STORE_SUBDOMAIN_2 = 'service-test-store-branch-names';
    let storeId: string;

    beforeAll(async () => {
        await prisma.branch.deleteMany({ where: { store: { ownerId: TEST_USER_ID_2 } } });
        await prisma.store.deleteMany({ where: { ownerId: TEST_USER_ID_2 } });
        await prisma.user.deleteMany({ where: { id: TEST_USER_ID_2 } });

        await prisma.user.create({
            data: {
                id: TEST_USER_ID_2,
                email: 'branch-names@test.com',
                username: 'branchnamesuser',
                supabaseId: 'supabase-branch-names-id',
                subscription: { create: { accountType: AccountType.ENTERPRISE } },
            },
        });

        const store = await createStoreService(
            { name: 'Branch Names Test Store', description: 'Testing name uniqueness', subdomain: TEST_STORE_SUBDOMAIN_2, email: null, phone: null, address: null, supportsDelivery: true, supportsPickup: true, deliveryFlatRate: null, deliveryFreeAbove: null, taxRate: null, storefrontEnabled: true },
            TEST_USER_ID_2
        );
        storeId = store.id;
    });

    afterAll(async () => {
        await prisma.branch.deleteMany({ where: { store: { ownerId: TEST_USER_ID_2 } } });
        await prisma.store.deleteMany({ where: { ownerId: TEST_USER_ID_2 } });
        await prisma.user.deleteMany({ where: { id: TEST_USER_ID_2 } });
    });

    it('rejects creating a branch with the same name (exact match) as an existing one', async () => {
        // The store's auto-created main branch is named after the store itself.
        let rejected = false;
        try {
            const branchDefs = { email: null, phone: null, address: null, supportsDelivery: true as const, supportsPickup: true as const, deliveryFlatRate: null, deliveryFreeAbove: null };
            await createBranchService(
                { name: 'Branch Names Test Store', storeId, isMain: false, ...branchDefs },
                TEST_USER_ID_2,
                TEST_USER_ID_2
            );
        } catch (error) {
            rejected = true;
            expect((error as Error).message).toBe('errors.branch.nameTaken');
        }
        expect(rejected).toBe(true);
    });

    it('rejects creating a branch whose name only differs by case/whitespace', async () => {
        let rejected = false;
        try {
            await createBranchService(
                { name: '  branch names test store  ', storeId, isMain: false, email: null, phone: null, address: null, supportsDelivery: true, supportsPickup: true, deliveryFlatRate: null, deliveryFreeAbove: null },
                TEST_USER_ID_2,
                TEST_USER_ID_2
            );
        } catch {
            rejected = true;
        }
        expect(rejected).toBe(true);
    });

    it('allows a genuinely different name', async () => {
        const branch = await createBranchService(
            { name: 'Sucursal Norte', storeId, isMain: false, email: null, phone: null, address: null, supportsDelivery: true, supportsPickup: true, deliveryFlatRate: null, deliveryFreeAbove: null },
            TEST_USER_ID_2,
            TEST_USER_ID_2
        );
        expect(branch.name).toBe('Sucursal Norte');
    });

    it('rejects renaming a branch to collide with another branch of the same store', async () => {
        const target = await prisma.branch.findFirstOrThrow({ where: { storeId, name: 'Sucursal Norte' } });

        let rejected = false;
        try {
            await updateBranchService(target.id, storeId, { name: 'Branch Names Test Store' });
        } catch (error) {
            rejected = true;
            expect((error as Error).message).toBe('errors.branch.nameTaken');
        }
        expect(rejected).toBe(true);
    });

    it('allows updating a branch and keeping its own current name (no false self-collision)', async () => {
        const target = await prisma.branch.findFirstOrThrow({ where: { storeId, name: 'Sucursal Norte' } });

        const updated = await updateBranchService(target.id, storeId, { name: 'Sucursal Norte', phone: '+5491100000000' });
        expect(updated.name).toBe('Sucursal Norte');
        expect(updated.phone).toBe('+5491100000000');
    });

    it('the partial unique index backstops this at the DB level too', async () => {
        const mainBranch = await prisma.branch.findFirstOrThrow({ where: { storeId, name: 'Branch Names Test Store' } });

        let rejected = false;
        try {
            await prisma.branch.update({ where: { id: mainBranch.id }, data: { name: 'Sucursal Norte' } });
        } catch {
            rejected = true;
        }
        expect(rejected).toBe(true);
    });
});
