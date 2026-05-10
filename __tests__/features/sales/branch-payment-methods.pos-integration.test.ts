/**
 * Branch Payment Methods — POS Integration Tests (Task 5.1)
 *
 * Verifies:
 * - resolvePaymentMethods returns only the enabled methods from branch config
 * - resolvePaymentMethods returns an empty array when the branch has no configured methods
 * - resolvePaymentMethods falls back to non-account methods (undefined = loading) when no config exists
 * - resolveMethodLabels prefers custom labels from BranchPaymentMethod over i18n defaults
 *
 * Tests target the pure utility functions in resolve-payment-methods.ts,
 * avoiding React/jsdom rendering complexity while still verifying the
 * exact logic consumed by CheckoutPaymentStep, CheckoutSingleStep, and PaymentItem.
 */

import { describe, it, expect } from 'bun:test';

import {
    resolveMethodLabels,
    resolvePaymentMethods,
} from '@/features/sales/utils/resolve-payment-methods';
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types';

// ---------------------------------------------------------------------------
// Test 1: CheckoutPaymentStep shows only enabled methods from branch config
// ---------------------------------------------------------------------------

describe('CheckoutPaymentStep — shows only enabled methods from get-branch-payment-methods action', () => {
    it('should return only the enabled payment methods when branch is configured', () => {
        const branchPaymentMethods: BranchPaymentMethodRow[] = [
            { id: 'pm-1', method: 'CASH', label: null, isEnabled: true, surchargeRate: 0 },
            { id: 'pm-2', method: 'CARD', label: null, isEnabled: true, surchargeRate: 0 },
            // TRANSFER is disabled — should be excluded
            { id: 'pm-3', method: 'TRANSFER', label: null, isEnabled: false, surchargeRate: 0 },
        ] as unknown as BranchPaymentMethodRow[];

        const methods = resolvePaymentMethods(branchPaymentMethods);

        expect(methods).toHaveLength(2);
        expect(methods).toContain('CASH');
        expect(methods).toContain('CARD');
        expect(methods).not.toContain('TRANSFER');
    });

    it('should return enabled methods in their original config order', () => {
        const branchPaymentMethods: BranchPaymentMethodRow[] = [
            { id: 'pm-1', method: 'CARD', label: null, isEnabled: true, surchargeRate: 0 },
            { id: 'pm-2', method: 'CASH', label: null, isEnabled: true, surchargeRate: 0 },
            { id: 'pm-3', method: 'TRANSFER', label: null, isEnabled: true, surchargeRate: 0 },
        ] as unknown as BranchPaymentMethodRow[];

        const methods = resolvePaymentMethods(branchPaymentMethods);

        // Order should be preserved from the config
        expect(methods[0]).toBe('CARD');
        expect(methods[1]).toBe('CASH');
        expect(methods[2]).toBe('TRANSFER');
    });
});

// ---------------------------------------------------------------------------
// Test 2: resolvePaymentMethods returns [] when branch has no configured methods
//
// NOTE: An empty array means the branch config has been fetched and is empty
// (intentional — the caller must block checkout for unconfigured branches).
// Only undefined/null triggers the loading fallback.
// ---------------------------------------------------------------------------

describe('CheckoutPaymentStep — empty array returns no methods (unconfigured branch blocks checkout)', () => {
    it('should return an empty array when branchPaymentMethods is an empty array', () => {
        const methods = resolvePaymentMethods([]);

        expect(methods).toHaveLength(0);
        expect(methods).toEqual([]);
    });

    it('should return an empty array (not the full fallback set) when branch config is fetched but empty', () => {
        const methods = resolvePaymentMethods([]);

        // An empty config means the branch has no methods — checkout must not proceed
        expect(methods).not.toContain('MERCADOPAGO');
        expect(methods).not.toContain('CASH');
        expect(methods).not.toContain('CARD');
        expect(methods).not.toContain('TRANSFER');
        expect(methods).not.toContain('OTHER');
        expect(methods).not.toContain('ACCOUNT');
    });

    it('should fall back to the non-account method set when branchPaymentMethods is undefined (loading state)', () => {
        // undefined = config not yet fetched; fallback shows all methods except ACCOUNT
        // (ACCOUNT is gated by fiadoEnabled, which defaults to falsy here)
        const methods = resolvePaymentMethods(undefined);

        expect(methods).toContain('MERCADOPAGO');
        expect(methods).toContain('CASH');
        expect(methods).toContain('CARD');
        expect(methods).toContain('TRANSFER');
        expect(methods).toContain('OTHER');
        // ACCOUNT is excluded when fiadoEnabled is not passed (falsy)
        expect(methods).not.toContain('ACCOUNT');
    });
});

// ---------------------------------------------------------------------------
// Test 3: Custom labels from BranchPaymentMethod override i18n default labels
// ---------------------------------------------------------------------------

describe('CheckoutPaymentStep — custom labels from BranchPaymentMethod override default i18n labels', () => {
    it('should use the custom label from BranchPaymentMethod when present', () => {
        const branchPaymentMethods: BranchPaymentMethodRow[] = [
            { id: 'pm-1', method: 'CASH', label: 'Pesos en mano', isEnabled: true, surchargeRate: 0 },
            { id: 'pm-2', method: 'CARD', label: null, isEnabled: true, surchargeRate: 0 },
        ] as unknown as BranchPaymentMethodRow[];

        const defaultLabels: Record<string, string> = {
            CASH: 'Efectivo',
            CARD: 'Tarjeta',
        };

        const labels = resolveMethodLabels(['CASH', 'CARD'], defaultLabels, branchPaymentMethods);

        // Custom label should override the default
        expect(labels['CASH']).toBe('Pesos en mano');
        // Null label should fall back to default
        expect(labels['CARD']).toBe('Tarjeta');
    });

    it('should use default i18n labels when no custom label is set on any method', () => {
        const branchPaymentMethods: BranchPaymentMethodRow[] = [
            { id: 'pm-1', method: 'CASH', label: null, isEnabled: true, surchargeRate: 0 },
            { id: 'pm-2', method: 'TRANSFER', label: null, isEnabled: true, surchargeRate: 0 },
        ] as unknown as BranchPaymentMethodRow[];

        const defaultLabels: Record<string, string> = {
            CASH: 'Efectivo',
            TRANSFER: 'Transferencia',
        };

        const labels = resolveMethodLabels(['CASH', 'TRANSFER'], defaultLabels, branchPaymentMethods);

        expect(labels['CASH']).toBe('Efectivo');
        expect(labels['TRANSFER']).toBe('Transferencia');
    });

    it('should use default labels for all methods when branchPaymentMethods is undefined', () => {
        const defaultLabels: Record<string, string> = {
            CASH: 'Efectivo',
            CARD: 'Tarjeta',
            TRANSFER: 'Transferencia',
            MERCADOPAGO: 'MercadoPago',
            OTHER: 'Otro',
            ACCOUNT: 'Cuenta corriente',
        };

        const labels = resolveMethodLabels(
            ['CASH', 'CARD', 'TRANSFER', 'MERCADOPAGO', 'OTHER', 'ACCOUNT'],
            defaultLabels,
            undefined
        );

        expect(labels['CASH']).toBe('Efectivo');
        expect(labels['CARD']).toBe('Tarjeta');
        expect(labels['MERCADOPAGO']).toBe('MercadoPago');
    });
});
