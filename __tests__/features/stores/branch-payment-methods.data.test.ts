/**
 * Branch Payment Methods Data Layer Tests (Task 2.1)
 *
 * Verifies:
 * - getBranchPaymentMethodsData returns only enabled methods for a branchId
 * - updateBranchPaymentMethodsData upserts records correctly (creates new, updates existing)
 * - updateBranchPaymentMethodsSchema rejects invalid surchargeRate (negative or > 1)
 * - updateBranchPaymentMethodsSchema rejects invalid method values (not in OrderPaymentMethod enum)
 */

import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import { SurchargeType } from '@prisma/client';

import { getBranchPaymentMethodsData } from '@/features/stores/data/get-branch-payment-methods.data';
import { updateBranchPaymentMethodsData } from '@/features/stores/data/update-branch-payment-methods.data';
import { updateBranchPaymentMethodsSchema } from '@/features/stores/schemas/branch-payment-methods.schema';
import { prisma } from '@/lib/prisma';

const TEST_USER_ID = 'bpm-data-user-id';
const TEST_STORE_ID = 'bpm-data-store-id';
const TEST_BRANCH_ID = 'bpm-data-branch-id';

beforeAll(async () => {
    // Clean up in correct order
    await prisma.branchPaymentMethod.deleteMany({ where: { branchId: TEST_BRANCH_ID } });
    await prisma.branch.deleteMany({ where: { id: TEST_BRANCH_ID } });
    await prisma.store.deleteMany({ where: { id: TEST_STORE_ID } });
    await prisma.user.deleteMany({ where: { id: TEST_USER_ID } });

    // Setup fixtures
    await prisma.user.create({
        data: {
            id: TEST_USER_ID,
            email: 'bpm-data@test.com',
            username: 'bpmdatauser',
            supabaseId: 'supabase-bpm-data-id',
        },
    });

    await prisma.store.create({
        data: {
            id: TEST_STORE_ID,
            name: 'BPM Data Store',
            subdomain: 'bpm-data-store',
            ownerId: TEST_USER_ID,
        },
    });

    await prisma.branch.create({
        data: {
            id: TEST_BRANCH_ID,
            name: 'BPM Data Branch',
            storeId: TEST_STORE_ID,
        },
    });
});

afterAll(async () => {
    await prisma.branchPaymentMethod.deleteMany({ where: { branchId: TEST_BRANCH_ID } });
    await prisma.branch.deleteMany({ where: { id: TEST_BRANCH_ID } });
    await prisma.store.deleteMany({ where: { id: TEST_STORE_ID } });
    await prisma.user.deleteMany({ where: { id: TEST_USER_ID } });
});

describe('getBranchPaymentMethodsData', () => {
    it('should return only enabled payment methods for a given branchId', async () => {
        // Seed one enabled and one disabled method
        await prisma.branchPaymentMethod.createMany({
            data: [
                {
                    branchId: TEST_BRANCH_ID,
                    method: 'CASH',
                    isEnabled: true,
                },
                {
                    branchId: TEST_BRANCH_ID,
                    method: 'CARD',
                    isEnabled: false,
                },
            ],
        });

        const methods = await getBranchPaymentMethodsData(TEST_BRANCH_ID);

        expect(methods).toBeDefined();
        expect(methods.length).toBeGreaterThanOrEqual(1);
        expect(methods.every((m) => m.isEnabled)).toBe(true);
        expect(methods.map((m) => m.method)).toContain('CASH');
        expect(methods.map((m) => m.method)).not.toContain('CARD');

        // Decimal surchargeValue should be serialized to number
        methods.forEach((m) => {
            expect(typeof m.surchargeValue).toBe('number');
        });

        // Clean up for next test
        await prisma.branchPaymentMethod.deleteMany({ where: { branchId: TEST_BRANCH_ID } });
    });
});

describe('updateBranchPaymentMethodsData', () => {
    it('should create new records and update existing ones (upsert)', async () => {
        // First call: create TRANSFER record
        await updateBranchPaymentMethodsData(TEST_BRANCH_ID, TEST_STORE_ID, [
            { method: 'TRANSFER', isEnabled: true, label: 'Transferencia', surchargeType: SurchargeType.PERCENTAGE, surchargeValue: 0, posShowCollectionCard: true, posShowShareButtons: true, posShowQr: true, posShowBrands: true },
        ]);

        const afterCreate = await prisma.branchPaymentMethod.findUnique({
            where: { branchId_method: { branchId: TEST_BRANCH_ID, method: 'TRANSFER' } },
        });
        expect(afterCreate).not.toBeNull();
        expect(afterCreate!.label).toBe('Transferencia');
        expect(afterCreate!.isEnabled).toBe(true);

        // Second call: update the same record (change label and disable it)
        await updateBranchPaymentMethodsData(TEST_BRANCH_ID, TEST_STORE_ID, [
            { method: 'TRANSFER', isEnabled: false, label: 'Wire Transfer', surchargeType: SurchargeType.PERCENTAGE, surchargeValue: 0.02, posShowCollectionCard: true, posShowShareButtons: true, posShowQr: true, posShowBrands: true },
        ]);

        const afterUpdate = await prisma.branchPaymentMethod.findUnique({
            where: { branchId_method: { branchId: TEST_BRANCH_ID, method: 'TRANSFER' } },
        });
        expect(afterUpdate).not.toBeNull();
        expect(afterUpdate!.label).toBe('Wire Transfer');
        expect(afterUpdate!.isEnabled).toBe(false);
        expect(Number(afterUpdate!.surchargeValue)).toBe(0.02);

        // Clean up
        await prisma.branchPaymentMethod.deleteMany({ where: { branchId: TEST_BRANCH_ID } });
    });
});

describe('updateBranchPaymentMethodsSchema — surchargeRate validation', () => {
    it('should reject surchargeRate that is negative or greater than 1', async () => {
        const base = { branchId: 'b1', storeId: 's1' };

        await expect(
            updateBranchPaymentMethodsSchema.validate({
                ...base,
                methods: [{ method: 'CASH', isEnabled: true, surchargeRate: -0.01 }],
            })
        ).rejects.toThrow();

        await expect(
            updateBranchPaymentMethodsSchema.validate({
                ...base,
                methods: [{ method: 'CASH', isEnabled: true, surchargeRate: 1.01 }],
            })
        ).rejects.toThrow();
    });
});

describe('updateBranchPaymentMethodsSchema — method validation', () => {
    it('should reject invalid method values not in OrderPaymentMethod enum', async () => {
        await expect(
            updateBranchPaymentMethodsSchema.validate({
                branchId: 'b1',
                storeId: 's1',
                methods: [{ method: 'INVALID_METHOD', isEnabled: true, surchargeRate: 0 }],
            })
        ).rejects.toThrow();
    });
});
