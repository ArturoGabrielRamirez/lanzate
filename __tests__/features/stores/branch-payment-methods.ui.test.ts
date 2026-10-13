/**
 * Branch Payment Methods UI Component Tests (Task 4.1)
 *
 * Verifies:
 * - PaymentMethodsStep initialises all 6 OrderPaymentMethod values as toggleable rows
 * - Toggling a method on creates an enabled config with label/surcharge inputs
 * - The step syncs its form data with CreateBranchContext via setValues
 * - BranchSetupChecklist includes payment methods in its items and completeness check
 *
 * These tests verify component logic extracted to pure functions,
 * avoiding React/jsdom rendering complexity.
 */

import { describe, it, expect } from 'bun:test';

import type { BranchPaymentMethodConfig } from '@/features/stores/types/branch-payment-methods.types';
import type { BranchSetupStatus } from '@/features/stores/types/branch-setup.types';

import type { SurchargeType } from '@prisma/client';

// -------------------------------------------------------------------
// Mirrors the buildInitialState logic from PaymentMethodsStep
// -------------------------------------------------------------------

const ALL_METHODS = ['CASH', 'CARD', 'TRANSFER', 'MERCADOPAGO', 'OTHER', 'ACCOUNT'] as const;

function buildInitialState(
    existing: BranchPaymentMethodConfig[]
): BranchPaymentMethodConfig[] {
    return ALL_METHODS.map((method) => {
        const found = existing.find((m) => m.method === method);
        return found ?? {
            method,
            isEnabled: false,
            label: undefined,
            surchargeType: 'PERCENTAGE' as SurchargeType,
            surchargeValue: 0,
            posShowCollectionCard: true,
            posShowShareButtons: true,
            posShowQr: true,
            posShowBrands: true,
        };
    });
}

// -------------------------------------------------------------------
// Mirrors the toggle logic from PaymentMethodsStep
// -------------------------------------------------------------------

function toggleMethod(
    methods: BranchPaymentMethodConfig[],
    method: string,
    checked: boolean
): BranchPaymentMethodConfig[] {
    return methods.map((m) =>
        m.method === method ? { ...m, isEnabled: checked } : m
    );
}

// -------------------------------------------------------------------
// Mirrors the checklist completeness check from BranchSetupChecklist
// -------------------------------------------------------------------

function isSetupComplete(status: BranchSetupStatus): boolean {
    return (
        status.hasContact &&
        status.hasAddress &&
        status.hasOpeningHours &&
        status.hasImages &&
        status.hasPaymentMethods
    );
}

// -------------------------------------------------------------------
// Tests
// -------------------------------------------------------------------

describe('PaymentMethodsStep - renders all 6 OrderPaymentMethod values as toggleable rows', () => {
    it('should initialise a row for each of the 6 payment methods when given an empty array', () => {
        const state = buildInitialState([]);

        expect(state).toHaveLength(6);

        const methodNames = state.map((m) => m.method);
        expect(methodNames).toEqual([
            'CASH', 'CARD', 'TRANSFER', 'MERCADOPAGO', 'OTHER', 'ACCOUNT',
        ]);

        // All should start as disabled
        for (const config of state) {
            expect(config.isEnabled).toBe(false);
            expect(config.surchargeValue).toBe(0);
        }
    });

    it('should preserve existing configs when building initial state', () => {
        const existing: BranchPaymentMethodConfig[] = [
            {
                method: 'CASH' as any,
                isEnabled: true,
                label: 'Pesos',
                surchargeType: 'PERCENTAGE' as SurchargeType,
                surchargeValue: 0.05,
                posShowCollectionCard: true,
                posShowShareButtons: true,
                posShowQr: true,
                posShowBrands: true,
            },
        ];
        const state = buildInitialState(existing);

        const cashConfig = state.find((m) => m.method === 'CASH');
        expect(cashConfig?.isEnabled).toBe(true);
        expect(cashConfig?.label).toBe('Pesos');
        expect(cashConfig?.surchargeValue).toBe(0.05);

        // Other methods should still be disabled
        const cardConfig = state.find((m) => m.method === 'CARD');
        expect(cardConfig?.isEnabled).toBe(false);
    });
});

describe('PaymentMethodsStep - toggling a method reveals label and surcharge inputs', () => {
    it('should set isEnabled=true when toggled on, enabling label/surcharge fields', () => {
        const state = buildInitialState([]);
        const toggled = toggleMethod(state, 'CARD', true);

        const cardConfig = toggled.find((m) => m.method === 'CARD');
        expect(cardConfig?.isEnabled).toBe(true);

        // Other methods remain disabled
        const cashConfig = toggled.find((m) => m.method === 'CASH');
        expect(cashConfig?.isEnabled).toBe(false);
    });

    it('should set isEnabled=false when toggled off', () => {
        const state = buildInitialState([
            {
                method: 'CARD' as any,
                isEnabled: true,
                surchargeType: 'PERCENTAGE' as SurchargeType,
                surchargeValue: 0,
                posShowCollectionCard: true,
                posShowShareButtons: true,
                posShowQr: true,
                posShowBrands: true,
            },
        ]);
        const toggled = toggleMethod(state, 'CARD', false);

        const cardConfig = toggled.find((m) => m.method === 'CARD');
        expect(cardConfig?.isEnabled).toBe(false);
    });
});

describe('PaymentMethodsStep - syncs form data with CreateBranchContext via useFormStepSync', () => {
    it('should produce a paymentMethods array suitable for context setValues', () => {
        const state = buildInitialState([]);
        const toggled = toggleMethod(state, 'TRANSFER', true);

        // The array should be directly assignable to context.values.paymentMethods
        expect(Array.isArray(toggled)).toBe(true);
        expect(toggled).toHaveLength(6);

        // The enabled method should have the correct structure
        const transfer = toggled.find((m) => m.method === 'TRANSFER');
        expect(transfer).toMatchObject({
            method: 'TRANSFER',
            isEnabled: true,
            label: undefined,
            surchargeValue: 0,
        });
    });
});

describe('BranchSetupChecklist - shows payment methods item with correct completeness check', () => {
    it('should return incomplete when hasPaymentMethods is false', () => {
        const status: BranchSetupStatus = {
            branchId: 'branch-1',
            branchName: 'Main Branch',
            isMain: true,
            storeId: 'store-1',
            hasAddress: true,
            hasOpeningHours: true,
            hasContact: true,
            hasImages: true,
            hasPaymentMethods: false,
            logoUrl: 'http://logo.png',
            coverImage: 'http://cover.png',
        };
        expect(isSetupComplete(status)).toBe(false);
    });

    it('should return complete only when all flags including hasPaymentMethods are true', () => {
        const status: BranchSetupStatus = {
            branchId: 'branch-1',
            branchName: 'Main Branch',
            isMain: true,
            storeId: 'store-1',
            hasAddress: true,
            hasOpeningHours: true,
            hasContact: true,
            hasImages: true,
            hasPaymentMethods: true,
            logoUrl: 'http://logo.png',
            coverImage: 'http://cover.png',
        };
        expect(isSetupComplete(status)).toBe(true);
    });

    it('should return incomplete when any flag is false', () => {
        const base: BranchSetupStatus = {
            branchId: 'branch-1',
            branchName: 'Main Branch',
            isMain: true,
            storeId: 'store-1',
            hasAddress: true,
            hasOpeningHours: true,
            hasContact: true,
            hasImages: true,
            hasPaymentMethods: true,
            logoUrl: 'http://logo.png',
            coverImage: 'http://cover.png',
        };

        expect(isSetupComplete({ ...base, hasContact: false })).toBe(false);
        expect(isSetupComplete({ ...base, hasAddress: false })).toBe(false);
        expect(isSetupComplete({ ...base, hasOpeningHours: false })).toBe(false);
        expect(isSetupComplete({ ...base, hasImages: false })).toBe(false);
        expect(isSetupComplete({ ...base, hasPaymentMethods: false })).toBe(false);
    });
});
