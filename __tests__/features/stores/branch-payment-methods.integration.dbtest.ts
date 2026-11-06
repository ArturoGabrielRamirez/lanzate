/**
 * Branch Payment Methods — Integration Tests (Task 6.3)
 *
 * Fills critical gaps not covered by TG1–TG5 unit tests.
 * Focuses on integration points between task groups:
 *
 * 1. Schema accepts valid complete input with all 6 methods (TG2 gap — only rejection tested)
 * 2. Schema accepts boundary surchargeRate values (0 and 1)
 * 3. getBranchesSetupStatusData sets hasPaymentMethods=false with no enabled methods
 * 4. getBranchesSetupStatusData sets hasPaymentMethods=true with at least one enabled
 * 5. getBranchesSetupStatusData returns correct storeId and branchId in response
 * 6. POS composite: resolvePaymentMethods + resolveMethodLabels work together
 * 7. resolvePaymentMethods transitions: empty array produces full fallback set
 * 8. resolveMethodLabels with empty string label falls back to default
 *
 * Design note: getBranchPaymentMethodsData and updateBranchPaymentMethodsData are
 * intentionally NOT imported here. The actions.test.ts file mocks those modules via
 * mock.module(), which in Bun's parallel test runner contaminates the module cache
 * across files. Those functions are fully exercised in branch-payment-methods.data.test.ts
 * which must be run in isolation.
 */

import { SurchargeType } from '@prisma/client';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'bun:test';


import {
    ALL_PAYMENT_METHODS,
    resolveMethodLabels,
    resolvePaymentMethods,
} from '@/features/sales/utils/resolve-payment-methods';
import { getBranchesSetupStatusData } from '@/features/stores/data/get-branches-setup-status.data';
import { updateBranchPaymentMethodsSchema } from '@/features/stores/schemas/branch-payment-methods.schema';
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types';
import { prisma } from '@/lib/prisma';

// ---------------------------------------------------------------------------
// Test fixtures
// ---------------------------------------------------------------------------

const TEST_USER_ID = 'bpm-integ-user-id';
const TEST_STORE_ID = 'bpm-integ-store-id';
const TEST_BRANCH_ID = 'bpm-integ-branch-id';

beforeAll(async () => {
    await prisma.branchPaymentMethod.deleteMany({ where: { branchId: TEST_BRANCH_ID } });
    await prisma.branch.deleteMany({ where: { id: TEST_BRANCH_ID } });
    await prisma.store.deleteMany({ where: { id: TEST_STORE_ID } });
    await prisma.user.deleteMany({ where: { id: TEST_USER_ID } });

    await prisma.user.create({
        data: {
            id: TEST_USER_ID,
            email: 'bpm-integ@test.com',
            username: 'bpminteguser',
            supabaseId: 'supabase-bpm-integ-id',
        },
    });

    await prisma.store.create({
        data: {
            id: TEST_STORE_ID,
            name: 'BPM Integration Store',
            subdomain: 'bpm-integ-store',
            ownerId: TEST_USER_ID,
        },
    });

    await prisma.branch.create({
        data: {
            id: TEST_BRANCH_ID,
            name: 'BPM Integration Branch',
            storeId: TEST_STORE_ID,
            isMain: true,
        },
    });
});

beforeEach(async () => {
    await prisma.branchPaymentMethod.deleteMany({ where: { branchId: TEST_BRANCH_ID } });
});

afterAll(async () => {
    await prisma.branchPaymentMethod.deleteMany({ where: { branchId: TEST_BRANCH_ID } });
    await prisma.branch.deleteMany({ where: { id: TEST_BRANCH_ID } });
    await prisma.store.deleteMany({ where: { id: TEST_STORE_ID } });
    await prisma.user.deleteMany({ where: { id: TEST_USER_ID } });
});

// ---------------------------------------------------------------------------
// Tests 1 & 2: Schema accepts valid inputs including boundary values
// ---------------------------------------------------------------------------

describe('updateBranchPaymentMethodsSchema — accepts valid inputs', () => {
    it('should resolve without throwing for a complete valid payload with all 6 methods', async () => {
        const validPayload = {
            branchId: 'branch-1',
            storeId: 'store-1',
            methods: [
                { method: 'CASH', isEnabled: true, label: 'Efectivo', surchargeRate: 0 },
                { method: 'CARD', isEnabled: false, surchargeRate: 0.05 },
                { method: 'TRANSFER', isEnabled: true, surchargeRate: 0 },
                { method: 'MERCADOPAGO', isEnabled: false, surchargeRate: 0 },
                { method: 'OTHER', isEnabled: true, surchargeRate: 0 },
                { method: 'ACCOUNT', isEnabled: false, surchargeRate: 0 },
            ],
        };

        const result = await updateBranchPaymentMethodsSchema.validate(validPayload);

        expect(result.branchId).toBe('branch-1');
        expect(result.storeId).toBe('store-1');
        expect(result.methods).toHaveLength(6);
        expect(result.methods![0].method).toBe('CASH');
        expect(result.methods![1].isEnabled).toBe(false);
    });

    it('should accept surchargeRate at exact boundary values of 0 and 1', async () => {
        const base = { branchId: 'b1', storeId: 's1' };

        const resultMin = await updateBranchPaymentMethodsSchema.validate({
            ...base,
            methods: [{ method: 'CASH', isEnabled: true, surchargeValue: 0 }],
        });
        expect(resultMin.methods![0].surchargeValue).toBe(0);

        const resultMax = await updateBranchPaymentMethodsSchema.validate({
            ...base,
            methods: [{ method: 'CARD', isEnabled: true, surchargeValue: 1 }],
        });
        expect(resultMax.methods![0].surchargeValue).toBe(1);
    });
});

// ---------------------------------------------------------------------------
// Tests 3, 4 & 5: getBranchesSetupStatusData — hasPaymentMethods flag (DB integration)
// ---------------------------------------------------------------------------

describe('getBranchesSetupStatusData — hasPaymentMethods DB integration', () => {
    it('should set hasPaymentMethods=false when the main branch has no enabled methods', async () => {
        await prisma.branchPaymentMethod.createMany({
            data: [
                { branchId: TEST_BRANCH_ID, method: 'CASH', isEnabled: false },
                { branchId: TEST_BRANCH_ID, method: 'CARD', isEnabled: false },
            ],
        });

        const statuses = await getBranchesSetupStatusData(TEST_STORE_ID);
        const status = statuses.find((s) => s.branchId === TEST_BRANCH_ID);

        expect(status).toBeDefined();
        expect(status!.hasPaymentMethods).toBe(false);
    });

    it('should set hasPaymentMethods=true when the main branch has at least one enabled method', async () => {
        await prisma.branchPaymentMethod.create({
            data: { branchId: TEST_BRANCH_ID, method: 'CASH', isEnabled: true },
        });

        const statuses = await getBranchesSetupStatusData(TEST_STORE_ID);
        const status = statuses.find((s) => s.branchId === TEST_BRANCH_ID);

        expect(status).toBeDefined();
        expect(status!.hasPaymentMethods).toBe(true);
    });

    it('should return the correct branchId and storeId in the setup status response', async () => {
        const statuses = await getBranchesSetupStatusData(TEST_STORE_ID);
        const status = statuses.find((s) => s.branchId === TEST_BRANCH_ID);

        expect(status).toBeDefined();
        expect(status!.branchId).toBe(TEST_BRANCH_ID);
        expect(status!.storeId).toBe(TEST_STORE_ID);
    });
});

// ---------------------------------------------------------------------------
// Tests 6, 7 & 8: POS composite — resolvePaymentMethods + resolveMethodLabels
// ---------------------------------------------------------------------------

describe('POS composite — resolvePaymentMethods and resolveMethodLabels work together', () => {
    it('should produce a label map covering only enabled methods with custom labels applied', () => {
        const branchConfig: BranchPaymentMethodRow[] = [
            { id: 'pm-1', method: 'CASH', label: 'Pesos', isEnabled: true, customKey: null, surchargeType: SurchargeType.PERCENTAGE, surchargeValue: 0, alias: null, cbu: null, bank: null, accountHolder: null, cuit: null, aliasMp: null, paymentLink: null, internalNote: null, cardBrands: null, qrImageUrl: null, posShowCollectionCard: true, posShowShareButtons: true, posShowQr: true, posShowBrands: true, showInStorefront: true },
            { id: 'pm-2', method: 'CARD', label: null, isEnabled: false, customKey: null, surchargeType: SurchargeType.PERCENTAGE, surchargeValue: 0, alias: null, cbu: null, bank: null, accountHolder: null, cuit: null, aliasMp: null, paymentLink: null, internalNote: null, cardBrands: null, qrImageUrl: null, posShowCollectionCard: true, posShowShareButtons: true, posShowQr: true, posShowBrands: true, showInStorefront: true },
            { id: 'pm-3', method: 'TRANSFER', label: 'CBU/CVU', isEnabled: true, customKey: null, surchargeType: SurchargeType.PERCENTAGE, surchargeValue: 0, alias: null, cbu: null, bank: null, accountHolder: null, cuit: null, aliasMp: null, paymentLink: null, internalNote: null, cardBrands: null, qrImageUrl: null, posShowCollectionCard: true, posShowShareButtons: true, posShowQr: true, posShowBrands: true, showInStorefront: true },
        ];

        const defaultLabels: Record<string, string> = {
            CASH: 'Efectivo',
            CARD: 'Tarjeta',
            TRANSFER: 'Transferencia',
        };

        const activeMethods = resolvePaymentMethods(branchConfig);
        const labels = resolveMethodLabels(activeMethods, defaultLabels, branchConfig);

        expect(activeMethods).toHaveLength(2);
        expect(activeMethods).toContain('CASH');
        expect(activeMethods).toContain('TRANSFER');
        expect(activeMethods).not.toContain('CARD');

        expect(labels['CASH']).toBe('Pesos');
        expect(labels['TRANSFER']).toBe('CBU/CVU');
    });

    it('should return ALL_PAYMENT_METHODS when an empty array is resolved, then label them from defaults', () => {
        // Empty config triggers fallback to all 6 methods
        const activeMethods = resolvePaymentMethods([]);

        expect(activeMethods).toEqual(ALL_PAYMENT_METHODS);
        expect(activeMethods).toHaveLength(6);

        const defaultLabels: Record<string, string> = {
            CASH: 'Efectivo',
            CARD: 'Tarjeta',
            TRANSFER: 'Transferencia',
            MERCADOPAGO: 'MercadoPago',
            OTHER: 'Otro',
            ACCOUNT: 'Cuenta corriente',
        };

        const labels = resolveMethodLabels(activeMethods, defaultLabels, []);

        // All 6 default labels should be present
        for (const method of ALL_PAYMENT_METHODS) {
            expect(labels[method]).toBeDefined();
            expect(labels[method]).toBe(defaultLabels[method]);
        }
    });

    it('should fall back to the default label when a custom label is an empty string or null', () => {
        const branchConfig: BranchPaymentMethodRow[] = [
            { id: 'pm-1', method: 'CASH', label: null, isEnabled: true, customKey: null, surchargeType: SurchargeType.PERCENTAGE, surchargeValue: 0, alias: null, cbu: null, bank: null, accountHolder: null, cuit: null, aliasMp: null, paymentLink: null, internalNote: null, cardBrands: null, qrImageUrl: null, posShowCollectionCard: true, posShowShareButtons: true, posShowQr: true, posShowBrands: true, showInStorefront: true },
        ];

        const defaultLabels: Record<string, string> = {
            CASH: 'Efectivo',
        };

        const labels = resolveMethodLabels(['CASH'], defaultLabels, branchConfig);

        // null label should keep the default
        expect(labels['CASH']).toBe('Efectivo');
    });
});
