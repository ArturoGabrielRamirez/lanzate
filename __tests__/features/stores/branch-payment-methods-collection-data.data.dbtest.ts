/**
 * Branch Payment Methods Collection Data — Data Layer Tests (Task Group 3)
 *
 * Verifies:
 * 1. getBranchPaymentMethodsData returns the new collection data fields when populated
 * 2. updateBranchPaymentMethodsData upserts new fields and normalizes empty strings to null
 * 3. getAllBranchPaymentMethodsData (enabledOnly=false) also exposes the new fields
 *
 * Each test run generates unique IDs to prevent cross-run DB state contamination.
 */

import { randomUUID } from 'crypto';

import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import { getBranchPaymentMethodsData } from '@/features/stores/data/get-branch-payment-methods.data';
import { updateBranchPaymentMethodsData } from '@/features/stores/data/update-branch-payment-methods.data';
import { prisma } from '@/lib/prisma';

// Unique suffix per test run — prevents cross-run contamination in parallel CI
const RUN_ID = randomUUID().slice(0, 8);
const TEST_USER_ID = `bpm-coll-data-user-${RUN_ID}`;
const TEST_STORE_ID = `bpm-coll-data-store-${RUN_ID}`;
const TEST_BRANCH_ID = `bpm-coll-data-branch-${RUN_ID}`;

beforeAll(async () => {
    await prisma.branchPaymentMethod.deleteMany({ where: { branchId: TEST_BRANCH_ID } });
    await prisma.branch.deleteMany({ where: { id: TEST_BRANCH_ID } });
    await prisma.store.deleteMany({ where: { id: TEST_STORE_ID } });
    await prisma.user.deleteMany({ where: { id: TEST_USER_ID } });

    await prisma.user.create({
        data: {
            id: TEST_USER_ID,
            email: `bpm-coll-data-${RUN_ID}@test.com`,
            username: `bpmcolldatauser${RUN_ID}`,
            supabaseId: `supabase-bpm-coll-data-${RUN_ID}`,
        },
    });

    await prisma.store.create({
        data: {
            id: TEST_STORE_ID,
            name: 'BPM Collection Data Store',
            subdomain: `bpm-coll-data-store-${RUN_ID}`,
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
        await updateBranchPaymentMethodsData(TEST_BRANCH_ID, TEST_STORE_ID, [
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
                posShowCollectionCard: true,
                posShowShareButtons: true,
                posShowQr: true,
                posShowBrands: true,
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

describe('updateBranchPaymentMethodsData — IDOR fix (docs/branch-create.md #68)', () => {
    it('rejects a branchId that belongs to a different store, without touching the victim branch', async () => {
        const attackerStoreId = `bpm-idor-attacker-store-${RUN_ID}`;
        const victimStoreId = `bpm-idor-victim-store-${RUN_ID}`;
        const victimBranchId = `bpm-idor-victim-branch-${RUN_ID}`;

        await prisma.branchPaymentMethod.deleteMany({ where: { branchId: victimBranchId } });
        await prisma.branch.deleteMany({ where: { id: victimBranchId } });
        await prisma.store.deleteMany({ where: { id: { in: [attackerStoreId, victimStoreId] } } });

        await prisma.store.create({
            data: { id: attackerStoreId, name: 'IDOR Attacker Store', subdomain: `bpm-idor-attacker-${RUN_ID}`, ownerId: TEST_USER_ID },
        });
        await prisma.store.create({
            data: { id: victimStoreId, name: 'IDOR Victim Store', subdomain: `bpm-idor-victim-${RUN_ID}`, ownerId: TEST_USER_ID },
        });
        await prisma.branch.create({
            data: { id: victimBranchId, name: 'IDOR Victim Branch', storeId: victimStoreId },
        });
        await prisma.branchPaymentMethod.create({
            data: { branchId: victimBranchId, method: 'TRANSFER', isEnabled: true, surchargeValue: 0, alias: 'victima.alias', cbu: '0000111122223333444455' },
        });

        // Caller has legitimate access to attackerStoreId, but submits the
        // victim's branchId — must be rejected before touching anything.
        let rejected = false;
        try {
            await updateBranchPaymentMethodsData(victimBranchId, attackerStoreId, [
                { method: 'TRANSFER', isEnabled: true, surchargeType: 'PERCENTAGE', surchargeValue: 0, alias: 'atacante.alias', cbu: '9999888877776666555544', posShowCollectionCard: true, posShowShareButtons: true, posShowQr: true, posShowBrands: true },
            ]);
        } catch {
            rejected = true;
        }
        expect(rejected).toBe(true);

        // The victim's original payment method must be untouched — no
        // delete, no overwrite.
        const victimRecord = await prisma.branchPaymentMethod.findFirst({ where: { branchId: victimBranchId, method: 'TRANSFER' } });
        expect(victimRecord).not.toBeNull();
        expect(victimRecord!.alias).toBe('victima.alias');

        await prisma.branchPaymentMethod.deleteMany({ where: { branchId: victimBranchId } });
        await prisma.branch.deleteMany({ where: { id: victimBranchId } });
        await prisma.store.deleteMany({ where: { id: { in: [attackerStoreId, victimStoreId] } } });
    });

    it('still succeeds when branchId genuinely belongs to storeId', async () => {
        await updateBranchPaymentMethodsData(TEST_BRANCH_ID, TEST_STORE_ID, [
            { method: 'CASH', isEnabled: true, surchargeType: 'PERCENTAGE', surchargeValue: 0, posShowCollectionCard: true, posShowShareButtons: true, posShowQr: true, posShowBrands: true },
        ]);

        const record = await prisma.branchPaymentMethod.findFirst({ where: { branchId: TEST_BRANCH_ID, method: 'CASH' } });
        expect(record).not.toBeNull();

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
