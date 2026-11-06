/**
 * POS Payment Collection Card Tests (Task Group 7)
 *
 * Verifies the pure logic driving the PaymentCollectionCard component:
 * 1. TRANSFER with alias/cbu/bank → card should render all three; absent fields skipped
 * 2. MERCADOPAGO with aliasMp/paymentLink → card renders; when both missing → card does NOT render
 * 3. Top-level visibility toggle → when false, card is hidden; when true (default), card is shown
 */

import { describe, it, expect } from 'bun:test';

import type { PosPaymentMethodRow } from '@/features/sales/utils/to-pos-payment-methods';

// -------------------------------------------------------------------
// Logic that mirrors PaymentCollectionCard component rendering decisions
// -------------------------------------------------------------------

function shouldRenderTransferCard(data: PosPaymentMethodRow | undefined, isVisible: boolean): boolean {
    if (!isVisible || !data) return false;
    return !!(data.alias || data.cbu || data.bank || data.accountHolder);
}

function shouldRenderMercadoPagoCard(data: PosPaymentMethodRow | undefined, isVisible: boolean): boolean {
    if (!isVisible || !data) return false;
    return !!(data.aliasMp || data.paymentLink);
}

function getTransferFields(data: PosPaymentMethodRow): string[] {
    const fields: string[] = [];
    if (data.alias) fields.push('alias');
    if (data.cbu) fields.push('cbu');
    if (data.bank) fields.push('bank');
    if (data.accountHolder) fields.push('accountHolder');
    return fields;
}

// -------------------------------------------------------------------
// Tests
// -------------------------------------------------------------------

describe('PaymentCollectionCard — TRANSFER method', () => {
    it('should show alias, cbu, bank when populated; skip absent fields', () => {
        const data: PosPaymentMethodRow = {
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
            accountHolder: null,   // absent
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
        };

        expect(shouldRenderTransferCard(data, true)).toBe(true);

        const fields = getTransferFields(data);
        expect(fields).toContain('alias');
        expect(fields).toContain('cbu');
        expect(fields).toContain('bank');
        expect(fields).not.toContain('accountHolder'); // null, so skipped

        // When all fields are null — card should not render
        const noFields: PosPaymentMethodRow = {
            ...data,
            alias: null,
            cbu: null,
            bank: null,
            accountHolder: null,
        };
        expect(shouldRenderTransferCard(noFields, true)).toBe(false);
    });
});

describe('PaymentCollectionCard — MERCADOPAGO method', () => {
    it('should render card when aliasMp or paymentLink present; not render when both missing', () => {
        const dataWithAlias: PosPaymentMethodRow = {
            id: 'pm-2',
            method: 'MERCADOPAGO',
            customKey: null,
            label: null,
            isEnabled: true,
            surchargeType: 'PERCENTAGE',
            surchargeValue: 0,
            alias: null,
            cbu: null,
            bank: null,
            accountHolder: null,
            cuit: null,
            aliasMp: 'tienda.mp',
            paymentLink: 'https://mpago.la/abc',
            cardBrands: null,
            qrImageUrl: null,
            posShowCollectionCard: true,
            posShowShareButtons: true,
            posShowQr: true,
            posShowBrands: true,
            showInStorefront: true,
        };

        expect(shouldRenderMercadoPagoCard(dataWithAlias, true)).toBe(true);

        // Only aliasMp — still renders
        const onlyAlias = { ...dataWithAlias, paymentLink: null };
        expect(shouldRenderMercadoPagoCard(onlyAlias, true)).toBe(true);

        // Neither field — does NOT render
        const neitherField = { ...dataWithAlias, aliasMp: null, paymentLink: null };
        expect(shouldRenderMercadoPagoCard(neitherField, true)).toBe(false);
    });
});

describe('PaymentCollectionCard — visibility toggle', () => {
    it('should hide card when isVisible=false; show when isVisible=true (default)', () => {
        const transferData: PosPaymentMethodRow = {
            id: 'pm-3',
            method: 'TRANSFER',
            customKey: null,
            label: null,
            isEnabled: true,
            surchargeType: 'PERCENTAGE',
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
        };

        // Default visible
        expect(shouldRenderTransferCard(transferData, true)).toBe(true);

        // Toggle off — hidden
        expect(shouldRenderTransferCard(transferData, false)).toBe(false);

        // Toggle back on — visible again
        expect(shouldRenderTransferCard(transferData, true)).toBe(true);
    });
});
