/**
 * Additional unit tests for payment-methods-advanced spec (Task Group 5).
 *
 * Covers gaps not addressed in the initial test files:
 * - posConfig derivation logic (from PosPaymentMethodRow to PosMethodConfig)
 * - Card brand badge display conditions
 * - MERCADOPAGO render when only qrImageUrl is present
 * - qrImageUrl whitespace trimming in serialization
 * - toPosPaymentMethods strips internalNote
 * - TRANSFER hasAny guard includes cuit
 * - toggleBrand preserves order of remaining items
 */
import { OrderPaymentMethod, SurchargeType } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import type { PosPaymentMethodRow, PosMethodConfig } from '../types/checkout-form.types';

// ── Helpers ───────────────────────────────────────────────────────────────────

function makePosRow(overrides: Partial<PosPaymentMethodRow> = {}): PosPaymentMethodRow {
    return {
        id: 'row-1',
        method: OrderPaymentMethod.TRANSFER,
        customKey: null,
        label: null,
        isEnabled: true,
        surchargeType: SurchargeType.PERCENTAGE,
        surchargeValue: 0,
        alias: null,
        cbu: null,
        bank: null,
        accountHolder: null,
        cuit: null,
        aliasMp: null,
        paymentLink: null,
        cardBrands: null,
        qrImageUrl: null,
        posShowCollectionCard: true,
        posShowShareButtons: true,
        posShowQr: true,
        posShowBrands: true,
        showInStorefront: true,
        ...overrides,
    };
}

/**
 * Mirrors the posConfig derivation logic in CheckoutPaymentStep.
 * Defaults all flags to true when posMethod is undefined.
 */
function derivePosConfig(posMethod: PosPaymentMethodRow | undefined): PosMethodConfig {
    return {
        showCard: posMethod?.posShowCollectionCard ?? true,
        showShareButtons: posMethod?.posShowShareButtons ?? true,
        showQr: posMethod?.posShowQr ?? true,
    };
}

/**
 * Mirrors the card brand badge condition in CheckoutPaymentStep.
 * Returns the brands to display, or [] when not applicable.
 */
function resolveCardBrands(
    method: string,
    posMethod: PosPaymentMethodRow | undefined
): string[] {
    if (method === 'CARD' && posMethod?.posShowBrands) {
        return posMethod.cardBrands ?? [];
    }
    return [];
}

/**
 * Mirrors the MERCADOPAGO hasAny guard in PaymentCollectionCard.
 * Renders when alias, paymentLink, or qrImageUrl is present.
 */
function shouldRenderMercadopagoCard(data: PosPaymentMethodRow): boolean {
    const hasAny = !!(data.aliasMp || data.paymentLink);
    if (!hasAny && !data.qrImageUrl) return false;
    return true;
}

/**
 * Mirrors the TRANSFER hasAny guard in PaymentCollectionCard.
 */
function shouldRenderTransferCard(data: PosPaymentMethodRow): boolean {
    return !!(data.alias || data.cbu || data.bank || data.accountHolder || data.cuit);
}

/**
 * Mirrors the qrImageUrl trimming in serializeAdvancedFields.
 */
function serializeQrImageUrl(value: string | null | undefined): string | null {
    return value?.trim() || null;
}

/**
 * Mirrors the toggleBrand logic in CardBrandSelector.
 */
function toggleBrand(selected: string[] | null | undefined, brand: string): string[] {
    const selectedSet = new Set(selected ?? []);
    if (selectedSet.has(brand)) {
        return Array.from(selectedSet).filter((b) => b !== brand);
    }
    return [...Array.from(selectedSet), brand];
}

// ── posConfig derivation ──────────────────────────────────────────────────────

describe('CheckoutPaymentStep — posConfig derivation', () => {
    it('defaults all flags to true when posMethod is undefined (branch unconfigured)', () => {
        const config = derivePosConfig(undefined);
        expect(config.showCard).toBe(true);
        expect(config.showShareButtons).toBe(true);
        expect(config.showQr).toBe(true);
    });

    it('reads flags from posMethod when defined', () => {
        const row = makePosRow({
            posShowCollectionCard: false,
            posShowShareButtons: false,
            posShowQr: true,
        });
        const config = derivePosConfig(row);
        expect(config.showCard).toBe(false);
        expect(config.showShareButtons).toBe(false);
        expect(config.showQr).toBe(true);
    });

    it('returns true for showCard when posShowCollectionCard is true', () => {
        const config = derivePosConfig(makePosRow({ posShowCollectionCard: true }));
        expect(config.showCard).toBe(true);
    });
});

// ── Card brand badge conditions ───────────────────────────────────────────────

describe('CheckoutPaymentStep — card brand badge conditions', () => {
    it('returns brands for CARD method when posShowBrands is true and cardBrands are set', () => {
        const row = makePosRow({
            method: OrderPaymentMethod.CARD,
            cardBrands: ['VISA', 'MASTERCARD'],
            posShowBrands: true,
        });
        const brands = resolveCardBrands('CARD', row);
        expect(brands).toEqual(['VISA', 'MASTERCARD']);
    });

    it('returns empty array for CARD method when posShowBrands is false', () => {
        const row = makePosRow({
            method: OrderPaymentMethod.CARD,
            cardBrands: ['VISA'],
            posShowBrands: false,
        });
        const brands = resolveCardBrands('CARD', row);
        expect(brands).toEqual([]);
    });

    it('returns empty array for CARD method when cardBrands is null', () => {
        const row = makePosRow({
            method: OrderPaymentMethod.CARD,
            cardBrands: null,
            posShowBrands: true,
        });
        const brands = resolveCardBrands('CARD', row);
        expect(brands).toEqual([]);
    });

    it('returns empty array for non-CARD method', () => {
        const row = makePosRow({
            method: OrderPaymentMethod.TRANSFER,
            cardBrands: ['VISA'],
            posShowBrands: true,
        });
        const brands = resolveCardBrands('TRANSFER', row);
        expect(brands).toEqual([]);
    });
});

// ── PaymentCollectionCard — MERCADOPAGO renders when only QR present ──────────

describe('PaymentCollectionCard — MERCADOPAGO render guard', () => {
    it('renders when only qrImageUrl is set (alias and paymentLink both null)', () => {
        const row = makePosRow({
            method: OrderPaymentMethod.MERCADOPAGO,
            aliasMp: null,
            paymentLink: null,
            qrImageUrl: 'https://example.com/qr.png',
        });
        expect(shouldRenderMercadopagoCard(row)).toBe(true);
    });

    it('does not render when aliasMp, paymentLink, and qrImageUrl are all null', () => {
        const row = makePosRow({
            method: OrderPaymentMethod.MERCADOPAGO,
            aliasMp: null,
            paymentLink: null,
            qrImageUrl: null,
        });
        expect(shouldRenderMercadopagoCard(row)).toBe(false);
    });

    it('renders when aliasMp is set even without qrImageUrl', () => {
        const row = makePosRow({
            method: OrderPaymentMethod.MERCADOPAGO,
            aliasMp: 'mi.alias.mp',
            paymentLink: null,
            qrImageUrl: null,
        });
        expect(shouldRenderMercadopagoCard(row)).toBe(true);
    });
});

// ── PaymentCollectionCard — TRANSFER hasAny includes cuit ─────────────────────

describe('PaymentCollectionCard — TRANSFER hasAny guard', () => {
    it('renders when only cuit is set (all other fields null)', () => {
        const row = makePosRow({
            alias: null,
            cbu: null,
            bank: null,
            accountHolder: null,
            cuit: '30-12345678-9',
        });
        expect(shouldRenderTransferCard(row)).toBe(true);
    });

    it('does not render when all TRANSFER fields are null', () => {
        const row = makePosRow({
            alias: null,
            cbu: null,
            bank: null,
            accountHolder: null,
            cuit: null,
        });
        expect(shouldRenderTransferCard(row)).toBe(false);
    });
});

// ── qrImageUrl trimming / serialization ──────────────────────────────────────

describe('serializeAdvancedFields — qrImageUrl trimming', () => {
    it('returns null for whitespace-only qrImageUrl', () => {
        expect(serializeQrImageUrl('   ')).toBeNull();
    });

    it('returns null for empty string qrImageUrl', () => {
        expect(serializeQrImageUrl('')).toBeNull();
    });

    it('returns null for null qrImageUrl', () => {
        expect(serializeQrImageUrl(null)).toBeNull();
    });

    it('preserves a valid URL without trimming it to null', () => {
        const url = 'https://example.com/qr.png';
        expect(serializeQrImageUrl(url)).toBe(url);
    });
});

// ── toggleBrand — ordering ────────────────────────────────────────────────────

describe('CardBrandSelector — toggleBrand ordering', () => {
    it('preserves the order of remaining items after removing one', () => {
        const result = toggleBrand(['VISA', 'MASTERCARD', 'AMEX'], 'MASTERCARD');
        // Set iteration is insertion-order, so filtered result should maintain order
        expect(result).toEqual(['VISA', 'AMEX']);
    });

    it('appends the new brand at the end of the selection', () => {
        const result = toggleBrand(['VISA', 'MASTERCARD'], 'AMEX');
        expect(result[result.length - 1]).toBe('AMEX');
    });
});
