/**
 * Component logic tests for config dialog components (payment-methods-advanced spec).
 *
 * Tests the pure business logic of CardBrandSelector and PosVisibilitySection
 * without needing a DOM (these test the toggle/visibility decision rules).
 */
import { OrderPaymentMethod, SurchargeType } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import type { BranchPaymentMethodConfig } from '../types/branch-payment-methods.types';

// ── Helper: build a minimal BranchPaymentMethodConfig ─────────────────────────

function makeConfig(overrides: Partial<BranchPaymentMethodConfig> = {}): BranchPaymentMethodConfig {
    return {
        method: OrderPaymentMethod.CARD,
        customKey: null,
        isEnabled: true,
        surchargeType: SurchargeType.PERCENTAGE,
        surchargeValue: 0,
        posShowCollectionCard: true,
        posShowShareButtons: true,
        posShowQr: true,
        posShowBrands: true,
        ...overrides,
    };
}

// ── CardBrandSelector toggle logic ────────────────────────────────────────────

/**
 * Mirrors the toggle logic inside CardBrandSelector.handleToggle.
 */
function toggleBrand(selected: string[] | null | undefined, brand: string): string[] {
    const selectedSet = new Set(selected ?? []);
    if (selectedSet.has(brand)) {
        return Array.from(selectedSet).filter((b) => b !== brand);
    }
    return [...Array.from(selectedSet), brand];
}

describe('CardBrandSelector — toggle logic', () => {
    it('adds a brand when it is not currently selected', () => {
        const result = toggleBrand([], 'VISA');
        expect(result).toContain('VISA');
    });

    it('removes a brand when it is already selected', () => {
        const result = toggleBrand(['VISA', 'MASTERCARD'], 'VISA');
        expect(result).not.toContain('VISA');
        expect(result).toContain('MASTERCARD');
    });

    it('handles null selection as empty (adds brand)', () => {
        const result = toggleBrand(null, 'AMEX');
        expect(result).toEqual(['AMEX']);
    });

    it('handles undefined selection as empty (adds brand)', () => {
        const result = toggleBrand(undefined, 'NARANJA');
        expect(result).toEqual(['NARANJA']);
    });
});

// ── PosVisibilitySection visibility rules ─────────────────────────────────────

/**
 * Mirrors the hasAnyToggle condition inside PosVisibilitySection.
 */
function hasVisibilityToggles(config: BranchPaymentMethodConfig): boolean {
    const isTransferOrMp =
        config.method === OrderPaymentMethod.TRANSFER ||
        config.method === OrderPaymentMethod.MERCADOPAGO;
    const isCardWithBrands =
        config.method === OrderPaymentMethod.CARD && !!(config.cardBrands?.length);
    return isTransferOrMp || isCardWithBrands;
}

describe('PosVisibilitySection — visibility rules', () => {
    it('renders (returns true) for TRANSFER method', () => {
        expect(hasVisibilityToggles(makeConfig({ method: OrderPaymentMethod.TRANSFER }))).toBe(true);
    });

    it('renders (returns true) for MERCADOPAGO method', () => {
        expect(hasVisibilityToggles(makeConfig({ method: OrderPaymentMethod.MERCADOPAGO }))).toBe(true);
    });

    it('renders (returns true) for CARD method when cardBrands is non-empty', () => {
        expect(
            hasVisibilityToggles(makeConfig({ method: OrderPaymentMethod.CARD, cardBrands: ['VISA'] }))
        ).toBe(true);
    });

    it('returns false for CASH method', () => {
        expect(hasVisibilityToggles(makeConfig({ method: OrderPaymentMethod.CASH }))).toBe(false);
    });

    it('returns false for ACCOUNT method', () => {
        expect(hasVisibilityToggles(makeConfig({ method: OrderPaymentMethod.ACCOUNT }))).toBe(false);
    });

    it('returns false for CARD method with empty/null cardBrands', () => {
        expect(hasVisibilityToggles(makeConfig({ method: OrderPaymentMethod.CARD, cardBrands: null }))).toBe(false);
        expect(hasVisibilityToggles(makeConfig({ method: OrderPaymentMethod.CARD, cardBrands: [] }))).toBe(false);
        expect(hasVisibilityToggles(makeConfig({ method: OrderPaymentMethod.CARD, cardBrands: undefined }))).toBe(false);
    });
});

// ── PaymentMethodConfigDialog — section gating logic ─────────────────────────

/**
 * Mirrors the conditions used in PaymentMethodConfigDialog to show/hide sections.
 */
function getDialogSections(config: BranchPaymentMethodConfig, isCustom: boolean) {
    return {
        showCardBrands: !isCustom && config.method === OrderPaymentMethod.CARD,
        showQrUpload: !isCustom && config.method === OrderPaymentMethod.MERCADOPAGO,
        showPosVisibility: hasVisibilityToggles(config),
    };
}

describe('PaymentMethodConfigDialog — section gating', () => {
    it('shows card brand selector only for CARD method (not custom)', () => {
        const sections = getDialogSections(makeConfig({ method: OrderPaymentMethod.CARD }), false);
        expect(sections.showCardBrands).toBe(true);
        expect(sections.showQrUpload).toBe(false);
    });

    it('shows QR upload only for MERCADOPAGO method (not custom)', () => {
        const sections = getDialogSections(makeConfig({ method: OrderPaymentMethod.MERCADOPAGO }), false);
        expect(sections.showQrUpload).toBe(true);
        expect(sections.showCardBrands).toBe(false);
    });

    it('does not show card brands for custom CARD method', () => {
        const sections = getDialogSections(
            makeConfig({ method: OrderPaymentMethod.CARD, customKey: 'some-key' }),
            true
        );
        expect(sections.showCardBrands).toBe(false);
    });

    it('shows no sections for CASH method', () => {
        const sections = getDialogSections(makeConfig({ method: OrderPaymentMethod.CASH }), false);
        expect(sections.showCardBrands).toBe(false);
        expect(sections.showQrUpload).toBe(false);
        expect(sections.showPosVisibility).toBe(false);
    });
});
