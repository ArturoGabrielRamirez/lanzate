/**
 * Branch Payment Methods Collection Data — Data Layer Tests (Task Group 3)
 *
 * Verifies:
 * 1. getBranchPaymentMethodsData returns the new collection data fields when populated
 * 2. updateBranchPaymentMethodsData upserts new fields and normalizes empty strings to null
 * 3. getAllBranchPaymentMethodsData (enabledOnly=false) also exposes the new fields
 */

import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import { getBranchPaymentMethodsData } from '@/features/stores/data/get-branch-payment-methods.data';
import { updateBranchPaymentMethodsData } from '@/features/stores/data/update-branch-payment-methods.data';
import { prisma } from '@/lib/prisma';

const TEST_USER_ID = 'bpm-coll-data-user-id';
const TEST_STORE_ID = 'bpm-coll-data-store-id';
const TEST_BRANCH_ID = 'bpm-coll-data-branch-id';

beforeAll(async () => {
    await prisma.branchPaymentMethod.deleteMany({ where: { branchId: TEST_BRANCH_ID } });
    await prisma.branch.deleteMany({ where: { id: TEST_BRANCH_ID } });
    await prisma.store.deleteMany({ where: { id: TEST_STORE_ID } });
    await prisma.user.deleteMany({ where: { id: TEST_USER_ID } });

    await prisma.user.create({
        data: {
            id: TEST_USER_ID,
            email: 'bpm-coll-data@test.com',
            username: 'bpmcolldatauser',
            supabaseId: 'supabase-bpm-coll-data-id',
        },
    });

    await prisma.store.create({
        data: {
            id: TEST_STORE_ID,
            name: 'BPM Collection Data Store',
            subdomain: 'bpm-coll-data-store',
            ownerId: TEST_USER_ID,
        },
    });

    await prisma.branch.create({
        data: {
            id: TEST_BRANCH_ID,
            name: 'BPM Collection Data Branch',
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

describe('getBranchPaymentMethodsData — collection data fields', () => {
    it('should return new collection data fields (alias, cbu, etc.) when populated', async () => {
        // Seed a TRANSFER method with all collection data fields
        await prisma.branchPaymentMethod.create({
            data: {
                branchId: TEST_BRANCH_ID,
                method: 'TRANSFER',
                isEnabled: true,
                surchargeValue: 0,
                alias: 'tienda.banco',
                cbu: '0110010200000100016505',
                bank: 'Banco Galicia',
                accountHolder: 'Mi Tienda SRL',
                cuit: '30-12345678-9',
                internalNote: 'Cuenta principal',
            },
        });

        const methods = await getBranchPaymentMethodsData(TEST_BRANCH_ID);

        const transfer = methods.find((m) => m.method === 'TRANSFER');
        expect(transfer).toBeDefined();
        expect(transfer!.alias).toBe('tienda.banco');
        expect(transfer!.cbu).toBe('0110010200000100016505');
        expect(transfer!.bank).toBe('Banco Galicia');
        expect(transfer!.accountHolder).toBe('Mi Tienda SRL');
        expect(transfer!.cuit).toBe('30-12345678-9');
        expect(transfer!.internalNote).toBe('Cuenta principal');

        await prisma.branchPaymentMethod.deleteMany({ where: { branchId: TEST_BRANCH_ID } });
    });
});

describe('updateBranchPaymentMethodsData — collection data fields', () => {
    it('should upsert new fields and normalize empty strings to null', async () => {
        // First: persist with collection data
        await updateBranchPaymentMethodsData(TEST_BRANCH_ID, [
            {
                method: 'TRANSFER',
                isEnabled: true,
                surchargeType: 'PERCENTAGE',
                surchargeValue: 0,
                alias: 'mi.alias',
                cbu: '',        // empty string → should be null
                bank: 'Banco X',
                accountHolder: null,
                cuit: undefined,
                aliasMp: null,
                paymentLink: null,
                internalNote: '  ',  // whitespace-only → should be null
            },
        ]);

        const record = await prisma.branchPaymentMethod.findFirst({
            where: { branchId: TEST_BRANCH_ID, method: 'TRANSFER' },
        });

        expect(record).not.toBeNull();
        expect(record!.alias).toBe('mi.alias');
        expect(record!.cbu).toBeNull();           // empty string normalized to null
        expect(record!.bank).toBe('Banco X');
        expect(record!.accountHolder).toBeNull();
        expect(record!.internalNote).toBeNull();  // whitespace-only normalized to null

        await prisma.branchPaymentMethod.deleteMany({ where: { branchId: TEST_BRANCH_ID } });
    });
});

describe('getBranchPaymentMethodsData(branchId, false) — disabled methods also expose new fields', () => {
    it('should expose collection data fields for disabled methods too', async () => {
        await prisma.branchPaymentMethod.create({
            data: {
                branchId: TEST_BRANCH_ID,
                method: 'MERCADOPAGO',
                isEnabled: false,
                surchargeValue: 0,
                aliasMp: 'tienda.mp',
                paymentLink: 'https://mpago.la/xyz',
            },
        });

        // enabledOnly=false returns all methods
        const methods = await getBranchPaymentMethodsData(TEST_BRANCH_ID, false);

        const mp = methods.find((m) => m.method === 'MERCADOPAGO');
        expect(mp).toBeDefined();
        expect(mp!.aliasMp).toBe('tienda.mp');
        expect(mp!.paymentLink).toBe('https://mpago.la/xyz');
        expect(mp!.isEnabled).toBe(false);

        await prisma.branchPaymentMethod.deleteMany({ where: { branchId: TEST_BRANCH_ID } });
    });
});
