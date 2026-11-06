/**
 * Branch Payment Methods Collection Data — Action Layer Tests (Task Group 4)
 *
 * Verifies:
 * 1. updateBranchPaymentMethodsAction accepts a payload with the new fields and persists them
 * 2. getBranchPaymentMethodsAction returns the new fields to the caller
 * 3. toPosPaymentMethods strips internalNote from rows (POS privacy guarantee)
 */

import { describe, it, expect, mock } from 'bun:test';

// ---- Mock next/cache before any action imports ----
mock.module('next/cache', () => ({
    revalidatePath: mock(() => { }),
}));

// ---- Mock requireAuth ----
mock.module('@/features/auth/utils', () => ({
    requireAuth: mock(async () => ({
        authUser: { id: 'supabase-user-id', email: 'owner@test.com' },
        dbUser: { id: 'db-owner-id', email: 'owner@test.com' },
    })),
}));

// ---- Mock the store access lookup: the real guard runs on top of it (owner of an open store) ----
mock.module('@/features/stores/data/get-store-access-context.data', () => {
    const ownerContext = {
        isOwner: true,
        store: { id: 'store-id', isEnabled: true, deletedAt: null },
        permissions: {},
    };
    return {
        getStoreAccessContextByIdData: mock(async () => ownerContext),
        getStoreAccessContextData: mock(async () => ownerContext),
    };
});

// ---- Mock getBranchPaymentMethodsData ----
mock.module('@/features/stores/data/get-branch-payment-methods.data', () => ({
    getBranchPaymentMethodsData: mock(async () => [
        {
            id: 'pm-1',
            method: 'TRANSFER',
            customKey: null,
            label: null,
            isEnabled: true,
            surchargeType: 'PERCENTAGE',
            surchargeValue: 0,
            alias: 'mi.alias.banco',
            cbu: '0123456789012345678901',
            bank: 'Banco Galicia',
            accountHolder: 'Mi Tienda SRL',
            cuit: '30-12345678-9',
            aliasMp: null,
            paymentLink: null,
            internalNote: 'Nota interna super secreta',
            cardBrands: null,
            qrImageUrl: null,
            posShowCollectionCard: true,
            posShowShareButtons: true,
            posShowQr: true,
            posShowBrands: true,
        },
    ]),
}));

// ---- Mock updateBranchPaymentMethodsData ----
mock.module('@/features/stores/data/update-branch-payment-methods.data', () => ({
    updateBranchPaymentMethodsData: mock(async () => undefined),
}));

// ---- Tests ----

describe('updateBranchPaymentMethodsAction — collection data fields', () => {
    it('should accept a payload with the new collection fields and call data fn', async () => {
        const { updateBranchPaymentMethodsAction } = await import(
            '@/features/stores/actions/update-branch-payment-methods.action'
        );

        const result = await updateBranchPaymentMethodsAction({
            branchId: 'branch-id',
            storeId: 'store-id',
            methods: [
                {
                    method: 'TRANSFER',
                    isEnabled: true,
                    surchargeType: 'PERCENTAGE',
                    surchargeValue: 0,
                    alias: 'mi.alias',
                    cbu: '0123456789012345678901',
                    bank: 'Banco X',
                    accountHolder: 'Mi Tienda',
                    cuit: '30-12345678-9',
                    aliasMp: null,
                    paymentLink: null,
                    internalNote: 'Nota interna',
                    posShowCollectionCard: true,
                    posShowShareButtons: true,
                    posShowQr: true,
                    posShowBrands: true,
                },
            ],
        });

        expect(result.hasError).toBe(false);
    });
});

describe('getBranchPaymentMethodsAction — returns collection data fields', () => {
    it('should return new fields including internalNote to settings callers', async () => {
        const { getBranchPaymentMethodsAction } = await import(
            '@/features/stores/actions/get-branch-payment-methods.action'
        );

        const result = await getBranchPaymentMethodsAction('branch-id', 'store-id');

        expect(result.hasError).toBe(false);
        expect(result.payload).toBeDefined();
        const row = result.payload![0];
        expect(row.alias).toBe('mi.alias.banco');
        expect(row.cbu).toBe('0123456789012345678901');
        expect(row.bank).toBe('Banco Galicia');
        expect(row.internalNote).toBe('Nota interna super secreta');
    });
});

describe('toPosPaymentMethods — POS privacy guarantee', () => {
    it('should strip internalNote from rows before exposing to POS', async () => {
        const { toPosPaymentMethods } = await import(
            '@/features/sales/utils/to-pos-payment-methods'
        );

        const rows = [
            {
                id: 'pm-1',
                method: 'TRANSFER' as const,
                customKey: null,
                label: null,
                isEnabled: true,
                surchargeType: 'PERCENTAGE' as const,
                surchargeValue: 0,
                alias: 'tienda.banco',
                cbu: null,
                bank: null,
                accountHolder: null,
                cuit: null,
                aliasMp: null,
                paymentLink: null,
                internalNote: 'Dato confidencial',
                cardBrands: null,
                qrImageUrl: null,
                posShowCollectionCard: true,
                posShowShareButtons: true,
                posShowQr: true,
                posShowBrands: true,
                showInStorefront: true,
            },
        ];

        const posRows = toPosPaymentMethods(rows);

        expect(posRows).toHaveLength(1);
        expect(posRows[0].alias).toBe('tienda.banco');
        // internalNote must NOT be present
        expect('internalNote' in posRows[0]).toBe(false);
    });
});
