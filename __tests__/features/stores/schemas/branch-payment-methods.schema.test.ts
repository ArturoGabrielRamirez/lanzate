/**
 * Branch Payment Methods Schema Tests (Task Group 2)
 *
 * Verifies:
 * 1. Schema accepts all new fields within max-length limits
 * 2. Schema rejects alias > 60 chars
 * 3. Schema rejects paymentLink > 500 chars
 * 4. Schema treats all new fields as optional
 */

import { describe, it, expect } from 'bun:test';

import { PAYMENT_METHOD_VALIDATION_KEYS } from '@/features/stores/constants/branch-payment-methods.constants';
import { branchPaymentMethodConfigSchema } from '@/features/stores/schemas/branch-payment-methods.schema';

describe('branchPaymentMethodConfigSchema — collection data fields', () => {
    it('should accept an object with all new fields populated within max-length limits', async () => {
        const result = await branchPaymentMethodConfigSchema.validate({
            method: 'TRANSFER',
            isEnabled: true,
            surchargeType: 'PERCENTAGE',
            surchargeValue: 0,
            alias: 'mi.alias.banco',
            cbu: '0123456789012345678901',
            bank: 'Banco Nación',
            accountHolder: 'Juan Pérez',
            cuit: '20-12345678-9',
            aliasMp: 'mi.alias.mp',
            paymentLink: 'https://mpago.la/abc123',
            internalNote: 'Nota interna del equipo',
        });

        expect(result.alias).toBe('mi.alias.banco');
        expect(result.cbu).toBe('0123456789012345678901');
        expect(result.bank).toBe('Banco Nación');
        expect(result.accountHolder).toBe('Juan Pérez');
        expect(result.cuit).toBe('20-12345678-9');
        expect(result.aliasMp).toBe('mi.alias.mp');
        expect(result.paymentLink).toBe('https://mpago.la/abc123');
        expect(result.internalNote).toBe('Nota interna del equipo');
    });

    it('should reject alias longer than 60 chars and surface ALIAS_MAX key', async () => {
        const longAlias = 'a'.repeat(61);

        await expect(
            branchPaymentMethodConfigSchema.validate({
                method: 'TRANSFER',
                isEnabled: true,
                surchargeType: 'PERCENTAGE',
                surchargeValue: 0,
                alias: longAlias,
            })
        ).rejects.toMatchObject({
            message: PAYMENT_METHOD_VALIDATION_KEYS.ALIAS_MAX,
        });
    });

    it('should reject paymentLink longer than 500 chars and surface PAYMENT_LINK_MAX key', async () => {
        const longLink = 'https://example.com/' + 'a'.repeat(490);

        await expect(
            branchPaymentMethodConfigSchema.validate({
                method: 'MERCADOPAGO',
                isEnabled: true,
                surchargeType: 'PERCENTAGE',
                surchargeValue: 0,
                paymentLink: longLink,
            })
        ).rejects.toMatchObject({
            message: PAYMENT_METHOD_VALIDATION_KEYS.PAYMENT_LINK_MAX,
        });
    });

    it('should treat all new fields as optional (object with only required fields validates)', async () => {
        const result = await branchPaymentMethodConfigSchema.validate({
            method: 'CASH',
            isEnabled: true,
            surchargeType: 'PERCENTAGE',
            surchargeValue: 0,
        });

        expect(result.method).toBe('CASH');
        expect(result.isEnabled).toBe(true);
        expect(result.alias).toBeUndefined();
        expect(result.cbu).toBeUndefined();
        expect(result.aliasMp).toBeUndefined();
        expect(result.paymentLink).toBeUndefined();
        expect(result.internalNote).toBeUndefined();
    });
});

describe('branchPaymentMethodConfigSchema — surcharge value limit', () => {
    it('should reject a percentage surcharge above 100 and surface the max percentage key', async () => {
        await expect(
            branchPaymentMethodConfigSchema.validate({
                method: 'CARD',
                isEnabled: true,
                surchargeType: 'PERCENTAGE',
                surchargeValue: 150,
            })
        ).rejects.toMatchObject({
            message: PAYMENT_METHOD_VALIDATION_KEYS.SURCHARGE_VALUE_MAX_PERCENTAGE,
        });
    });

    it('should accept 100 as a percentage surcharge', async () => {
        const result = await branchPaymentMethodConfigSchema.validate({
            method: 'CARD',
            isEnabled: true,
            surchargeType: 'PERCENTAGE',
            surchargeValue: 100,
        });

        expect(result.surchargeValue).toBe(100);
    });

    it('should accept a fixed surcharge above 100', async () => {
        const result = await branchPaymentMethodConfigSchema.validate({
            method: 'CARD',
            isEnabled: true,
            surchargeType: 'FIXED',
            surchargeValue: 1500,
        });

        expect(result.surchargeValue).toBe(1500);
    });
});
