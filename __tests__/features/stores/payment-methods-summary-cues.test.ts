/**
 * Payment Methods Summary Cues Tests (Task Group 6)
 *
 * Verifies:
 * 1. TRANSFER row with alias → alias pill should be shown (alias text truncated to ~24 chars)
 * 2. TRANSFER row enabled + no alias → warning shown; same row DISABLED → no warning
 * 3. MERCADOPAGO row enabled without aliasMp or paymentLink → warning; with either → no warning
 *
 * Tests verify the pure logic functions (isMissingRequired, alias display logic).
 */

import { describe, it, expect } from 'bun:test';

import type { BranchPaymentMethodConfig } from '@/features/stores/types/branch-payment-methods.types';
import { isMissingRequired } from '@/features/stores/utils/branch-payment-methods.utils';

// -------------------------------------------------------------------
// Alias pill display logic (mirrors alias-pill.tsx and payment-methods-step.tsx)
// -------------------------------------------------------------------

function shouldShowAliasPill(config: BranchPaymentMethodConfig): boolean {
    return (
        (config.method === 'TRANSFER' && !!config.alias) ||
        (config.method === 'MERCADOPAGO' && !!config.aliasMp)
    );
}

function getAliasDisplayText(alias: string): string {
    return alias.length > 24 ? `${alias.slice(0, 24)}…` : alias;
}

// -------------------------------------------------------------------
// Missing config badge logic
// -------------------------------------------------------------------

function shouldShowMissingBadge(config: BranchPaymentMethodConfig): boolean {
    return config.isEnabled && !config.customKey && isMissingRequired(config);
}

// -------------------------------------------------------------------
// Tests
// -------------------------------------------------------------------

describe('AliasPill display logic — TRANSFER row with alias', () => {
    it('should show alias pill when TRANSFER has alias set, truncating to 24 chars', () => {
        const longAlias = 'mi.alias.largo.banco.republica.argentina';
        const config: BranchPaymentMethodConfig = {
            method: 'TRANSFER',
            isEnabled: true,
            surchargeType: 'PERCENTAGE',
            surchargeValue: 0,
            alias: longAlias,
            posShowCollectionCard: true,
            posShowShareButtons: true,
            posShowQr: true,
            posShowBrands: true,
        };

        expect(shouldShowAliasPill(config)).toBe(true);

        // Long alias gets truncated — exactly first 24 chars + ellipsis
        const displayText = getAliasDisplayText(config.alias!);
        expect(displayText).toBe(`${longAlias.slice(0, 24)}…`);
        expect(displayText.startsWith(longAlias.slice(0, 24))).toBe(true);

        // Short alias — no truncation
        const shortAlias = 'mi.alias';
        expect(getAliasDisplayText(shortAlias)).toBe('mi.alias');

        // CASH — no alias pill
        const cashConfig: BranchPaymentMethodConfig = {
            method: 'CASH',
            isEnabled: true,
            surchargeType: 'PERCENTAGE',
            surchargeValue: 0,
            posShowCollectionCard: true,
            posShowShareButtons: true,
            posShowQr: true,
            posShowBrands: true,
        };
        expect(shouldShowAliasPill(cashConfig)).toBe(false);
    });
});

describe('MissingConfigBadge — TRANSFER enabled without alias', () => {
    it('should show warning when TRANSFER is enabled and has no alias; no warning when disabled', () => {
        const enabledNoAlias: BranchPaymentMethodConfig = {
            method: 'TRANSFER',
            isEnabled: true,
            surchargeType: 'PERCENTAGE',
            surchargeValue: 0,
            alias: undefined,
            posShowCollectionCard: true,
            posShowShareButtons: true,
            posShowQr: true,
            posShowBrands: true,
        };

        expect(shouldShowMissingBadge(enabledNoAlias)).toBe(true);

        // Same config but disabled — no warning
        const disabledNoAlias = { ...enabledNoAlias, isEnabled: false };
        expect(shouldShowMissingBadge(disabledNoAlias)).toBe(false);

        // Has alias — no warning
        const withAlias = { ...enabledNoAlias, alias: 'mi.alias' };
        expect(shouldShowMissingBadge(withAlias)).toBe(false);
    });
});

describe('MissingConfigBadge — MERCADOPAGO enabled', () => {
    it('should show warning when MERCADOPAGO has neither aliasMp nor paymentLink; no warning with either', () => {
        const enabledNeitherField: BranchPaymentMethodConfig = {
            method: 'MERCADOPAGO',
            isEnabled: true,
            surchargeType: 'PERCENTAGE',
            surchargeValue: 0,
            aliasMp: undefined,
            paymentLink: undefined,
            posShowCollectionCard: true,
            posShowShareButtons: true,
            posShowQr: true,
            posShowBrands: true,
        };

        expect(shouldShowMissingBadge(enabledNeitherField)).toBe(true);

        // Has aliasMp — no warning
        const withAliasMp = { ...enabledNeitherField, aliasMp: 'mp.tienda' };
        expect(shouldShowMissingBadge(withAliasMp)).toBe(false);

        // Has paymentLink — no warning
        const withPaymentLink = { ...enabledNeitherField, paymentLink: 'https://mpago.la/abc' };
        expect(shouldShowMissingBadge(withPaymentLink)).toBe(false);

        // Has both — no warning
        const withBoth = { ...enabledNeitherField, aliasMp: 'mp.tienda', paymentLink: 'https://mpago.la/abc' };
        expect(shouldShowMissingBadge(withBoth)).toBe(false);
    });
});
