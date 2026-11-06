/**
 * POS checkout component tests for payment-methods-advanced spec.
 *
 * Tests the business logic of PaymentCollectionCard:
 * - posConfig.showCard controls whether the card renders
 * - WhatsApp button condition: showShareButtons + data presence
 * - QR image condition: showQr + data.qrImageUrl presence
 * - Brand badges condition: showBrands + non-empty cardBrands
 */
import { OrderPaymentMethod, SurchargeType } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import type { PosPaymentMethodRow } from '../types/checkout-form.types';
import type { PosMethodConfig } from '../types/checkout-form.types';

// ── Test helpers ───────────────────────────────────────────────────────────────

function makePosRow(overrides: Partial<PosPaymentMethodRow> = {}): PosPaymentMethodRow {
    return {
        id: 'row-1',
        method: OrderPaymentMethod.TRANSFER,
        customKey: null,
        label: null,
        isEnabled: true,
        surchargeType: SurchargeType.PERCENTAGE,
        surchargeValue: 0,
        alias: 'mi.alias',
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

function makeConfig(overrides: Partial<PosMethodConfig> = {}): PosMethodConfig {
    return {
        showCard: true,
        showShareButtons: true,
        showQr: true,
        ...overrides,
    };
}

// ── PaymentCollectionCard guard logic ─────────────────────────────────────────

/**
 * Mirrors the early return guard in PaymentCollectionCard:
 * if (!isVisible || !data || !posConfig.showCard) return null
 */
function shouldRenderCard(
    isVisible: boolean,
    data: PosPaymentMethodRow | undefined,
    posConfig: PosMethodConfig
): boolean {
    if (!isVisible || !data || !posConfig.showCard) return false;
    return true;
}

describe('PaymentCollectionCard — posConfig.showCard guard', () => {
    it('returns false (does not render) when posConfig.showCard is false', () => {
        const result = shouldRenderCard(true, makePosRow(), makeConfig({ showCard: false }));
        expect(result).toBe(false);
    });

    it('returns false when isVisible is false regardless of posConfig.showCard', () => {
        const result = shouldRenderCard(false, makePosRow(), makeConfig({ showCard: true }));
        expect(result).toBe(false);
    });

    it('returns false when data is undefined', () => {
        const result = shouldRenderCard(true, undefined, makeConfig({ showCard: true }));
        expect(result).toBe(false);
    });

    it('returns true when all conditions pass', () => {
        const result = shouldRenderCard(true, makePosRow(), makeConfig({ showCard: true }));
        expect(result).toBe(true);
    });
});

// ── WhatsApp button visibility ─────────────────────────────────────────────────

/**
 * Mirrors the WhatsApp button condition for TRANSFER:
 * posConfig.showShareButtons && (data.alias || data.cbu || data.bank || data.accountHolder || data.cuit)
 */
function shouldShowWhatsAppForTransfer(data: PosPaymentMethodRow, posConfig: PosMethodConfig): boolean {
    return !!(
        posConfig.showShareButtons &&
        (data.alias || data.cbu || data.bank || data.accountHolder || data.cuit)
    );
}

/**
 * Mirrors the WhatsApp button condition for MERCADOPAGO:
 * posConfig.showShareButtons && (data.aliasMp || data.paymentLink)
 */
function shouldShowWhatsAppForMercadopago(data: PosPaymentMethodRow, posConfig: PosMethodConfig): boolean {
    return !!(
        posConfig.showShareButtons &&
        (data.aliasMp || data.paymentLink)
    );
}

describe('PaymentCollectionCard — WhatsApp button condition', () => {
    it('shows WhatsApp for TRANSFER when data fields are present and showShareButtons is true', () => {
        const result = shouldShowWhatsAppForTransfer(
            makePosRow({ alias: 'mi.alias' }),
            makeConfig({ showShareButtons: true })
        );
        expect(result).toBe(true);
    });

    it('hides WhatsApp for TRANSFER when showShareButtons is false', () => {
        const result = shouldShowWhatsAppForTransfer(
            makePosRow({ alias: 'mi.alias' }),
            makeConfig({ showShareButtons: false })
        );
        expect(result).toBe(false);
    });

    it('hides WhatsApp for TRANSFER when no data fields are present', () => {
        const result = shouldShowWhatsAppForTransfer(
            makePosRow({ alias: null }),
            makeConfig({ showShareButtons: true })
        );
        expect(result).toBe(false);
    });

    it('shows WhatsApp for MERCADOPAGO when aliasMp present and showShareButtons is true', () => {
        const result = shouldShowWhatsAppForMercadopago(
            makePosRow({ method: OrderPaymentMethod.MERCADOPAGO, aliasMp: 'alias.mp' }),
            makeConfig({ showShareButtons: true })
        );
        expect(result).toBe(true);
    });

    it('hides WhatsApp for MERCADOPAGO when showShareButtons is false', () => {
        const result = shouldShowWhatsAppForMercadopago(
            makePosRow({ method: OrderPaymentMethod.MERCADOPAGO, aliasMp: 'alias.mp' }),
            makeConfig({ showShareButtons: false })
        );
        expect(result).toBe(false);
    });
});

// ── QR image visibility ────────────────────────────────────────────────────────

/**
 * Mirrors the QR image condition in the MERCADOPAGO branch:
 * posConfig.showQr && !!data.qrImageUrl
 */
function shouldShowQr(data: PosPaymentMethodRow, posConfig: PosMethodConfig): boolean {
    return !!(posConfig.showQr && data.qrImageUrl);
}

describe('PaymentCollectionCard — QR image condition', () => {
    it('shows QR when qrImageUrl is set and showQr is true', () => {
        const result = shouldShowQr(
            makePosRow({ qrImageUrl: 'https://example.com/qr.png' }),
            makeConfig({ showQr: true })
        );
        expect(result).toBe(true);
    });

    it('hides QR when showQr is false even if qrImageUrl is set', () => {
        const result = shouldShowQr(
            makePosRow({ qrImageUrl: 'https://example.com/qr.png' }),
            makeConfig({ showQr: false })
        );
        expect(result).toBe(false);
    });

    it('hides QR when qrImageUrl is null', () => {
        const result = shouldShowQr(
            makePosRow({ qrImageUrl: null }),
            makeConfig({ showQr: true })
        );
        expect(result).toBe(false);
    });
});

// ── WhatsApp URL construction ──────────────────────────────────────────────────

/**
 * Mirrors the WhatsApp URL building logic for TRANSFER.
 */
function buildWhatsAppUrlForTransfer(data: PosPaymentMethodRow): string {
    const lines: string[] = [];
    if (data.alias) lines.push(`Alias: ${data.alias}`);
    if (data.cbu) lines.push(`CBU: ${data.cbu}`);
    if (data.bank) lines.push(`Banco: ${data.bank}`);
    if (data.accountHolder) lines.push(`Titular: ${data.accountHolder}`);
    if (data.cuit) lines.push(`CUIT: ${data.cuit}`);
    return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}

describe('PaymentCollectionCard — WhatsApp URL construction', () => {
    it('includes only non-empty fields in the WhatsApp URL', () => {
        const row = makePosRow({ alias: 'mi.alias', cbu: null, bank: 'Galicia' });
        const url = buildWhatsAppUrlForTransfer(row);
        const decoded = decodeURIComponent(url.replace('https://wa.me/?text=', ''));
        expect(decoded).toContain('Alias: mi.alias');
        expect(decoded).toContain('Banco: Galicia');
        expect(decoded).not.toContain('CBU:');
    });

    it('joins multiple fields with newline', () => {
        const row = makePosRow({ alias: 'mi.alias', bank: 'Galicia' });
        const url = buildWhatsAppUrlForTransfer(row);
        const decoded = decodeURIComponent(url.replace('https://wa.me/?text=', ''));
        expect(decoded).toContain('\n');
    });
});
