/**
 * BranchPaymentMethod Collection Data Model Tests
 *
 * Verifies that the BranchPaymentMethod Prisma model accepts the eight new
 * optional collection data fields (alias, cbu, bank, accountHolder, cuit,
 * aliasMp, paymentLink, internalNote) and that they round-trip via Prisma.
 *
 * Spec: 2026-05-09-payment-methods-alias (Task 1.1)
 */
import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import { prisma } from '@/lib/prisma';

const TEST_USER_ID = 'bpm-collection-data-user-id';
const TEST_STORE_ID = 'bpm-collection-data-store-id';
const TEST_BRANCH_ID = 'bpm-collection-data-branch-id';

beforeAll(async () => {
    await prisma.branchPaymentMethod.deleteMany({ where: { branchId: TEST_BRANCH_ID } });
    await prisma.branch.deleteMany({ where: { id: TEST_BRANCH_ID } });
    await prisma.store.deleteMany({ where: { id: TEST_STORE_ID } });
    await prisma.user.deleteMany({ where: { id: TEST_USER_ID } });

    await prisma.user.create({
        data: {
            id: TEST_USER_ID,
            email: 'bpm-collection-data@test.com',
            username: 'bpmcollectiondatauser',
            supabaseId: 'supabase-bpm-collection-data-id',
        },
    });

    await prisma.store.create({
        data: {
            id: TEST_STORE_ID,
            name: 'BPM Collection Data Store',
            subdomain: 'bpm-collection-data-store',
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

describe('BranchPaymentMethod — collection data fields', () => {
    it('round-trips all new optional fields when populated', async () => {
        const created = await prisma.branchPaymentMethod.create({
            data: {
                branchId: TEST_BRANCH_ID,
                method: 'TRANSFER',
                isEnabled: true,
                alias: 'tienda.lanzate',
                cbu: '0000003100012345678901',
                bank: 'Banco Nación',
                accountHolder: 'Lanzate SRL',
                cuit: '30-12345678-9',
                aliasMp: 'mp.tienda',
                paymentLink: 'https://mpago.la/abc123',
                internalNote: 'Cuenta principal',
            },
        });

        expect(created.alias).toBe('tienda.lanzate');
        expect(created.cbu).toBe('0000003100012345678901');
        expect(created.bank).toBe('Banco Nación');
        expect(created.accountHolder).toBe('Lanzate SRL');
        expect(created.cuit).toBe('30-12345678-9');
        expect(created.aliasMp).toBe('mp.tienda');
        expect(created.paymentLink).toBe('https://mpago.la/abc123');
        expect(created.internalNote).toBe('Cuenta principal');

        await prisma.branchPaymentMethod.delete({ where: { id: created.id } });
    });

    it('accepts a record without any of the new fields (all null)', async () => {
        const created = await prisma.branchPaymentMethod.create({
            data: {
                branchId: TEST_BRANCH_ID,
                method: 'CASH',
                isEnabled: true,
            },
        });

        expect(created.alias).toBeNull();
        expect(created.cbu).toBeNull();
        expect(created.bank).toBeNull();
        expect(created.accountHolder).toBeNull();
        expect(created.cuit).toBeNull();
        expect(created.aliasMp).toBeNull();
        expect(created.paymentLink).toBeNull();
        expect(created.internalNote).toBeNull();

        await prisma.branchPaymentMethod.delete({ where: { id: created.id } });
    });

    it('still enforces the @@unique([branchId, method, customKey]) constraint after the schema change', async () => {
        // PostgreSQL treats multiple NULLs as distinct in unique indexes, so we must
        // use a non-null customKey for both rows to trigger the actual constraint.
        const DUPLICATE_KEY = 'constraint-test-key';

        const first = await prisma.branchPaymentMethod.create({
            data: {
                branchId: TEST_BRANCH_ID,
                method: 'MERCADOPAGO',
                customKey: DUPLICATE_KEY,
                isEnabled: true,
                aliasMp: 'mp.alias.one',
            },
        });

        let error: Error | null = null;
        let second: { id: string } | null = null;
        try {
            second = await prisma.branchPaymentMethod.create({
                data: {
                    branchId: TEST_BRANCH_ID,
                    method: 'MERCADOPAGO',
                    customKey: DUPLICATE_KEY,
                    isEnabled: true,
                    aliasMp: 'mp.alias.two',
                },
            });
        } catch (e) {
            error = e as Error;
        }

        expect(error).not.toBeNull();

        // Cleanup — first row is guaranteed; second only if the constraint was not enforced
        await prisma.branchPaymentMethod.delete({ where: { id: first.id } });
        if (second) {
            await prisma.branchPaymentMethod.delete({ where: { id: second.id } });
        }
    });
});
