import { OrderPaymentMethod, SurchargeType } from '@prisma/client';

import { FIXED_METHODS } from '@/features/stores/constants/branch-payment-methods.constants';
import type { BranchPaymentMethodConfig } from '@/features/stores/types/branch-payment-methods.types';

/** Returns a stable key for a method config (customKey for custom, method name for fixed). */
export function getKey(config: BranchPaymentMethodConfig): string {
    return config.customKey ?? config.method;
}

/** Merges existing saved configs with the fixed method defaults, preserving custom entries. */
export function buildInitialState(existing: BranchPaymentMethodConfig[]): BranchPaymentMethodConfig[] {
    const fixed = FIXED_METHODS.map((method) => {
        const found = existing.find((m) => m.method === method && !m.customKey);
        return found ?? {
            method,
            customKey: null,
            isEnabled: false,
            label: undefined,
            surchargeType: SurchargeType.PERCENTAGE,
            surchargeValue: 0,
            alias: undefined,
            cbu: undefined,
            bank: undefined,
            accountHolder: undefined,
            cuit: undefined,
            aliasMp: undefined,
            paymentLink: undefined,
            internalNote: undefined,
            // Advanced fields defaults (payment-methods-advanced spec)
            cardBrands: undefined,
            qrImageUrl: undefined,
            posShowCollectionCard: true,
            posShowShareButtons: true,
            posShowQr: true,
            posShowBrands: true,
            showInStorefront: true,
        };
    });
    const custom = existing.filter((m) => m.customKey);
    return [...fixed, ...custom];
}

/** Creates a new custom payment method config with a fresh unique key. */
export function newCustomMethod(label: string): BranchPaymentMethodConfig {
    return {
        method: OrderPaymentMethod.OTHER,
        customKey: crypto.randomUUID(),
        isEnabled: true,
        label,
        surchargeType: SurchargeType.PERCENTAGE,
        surchargeValue: 0,
        alias: undefined,
        cbu: undefined,
        bank: undefined,
        accountHolder: undefined,
        cuit: undefined,
        aliasMp: undefined,
        paymentLink: undefined,
        internalNote: undefined,
        // Advanced fields defaults (payment-methods-advanced spec)
        cardBrands: undefined,
        qrImageUrl: undefined,
        posShowCollectionCard: true,
        posShowShareButtons: true,
        posShowQr: true,
        posShowBrands: true,
        showInStorefront: true,
    };
}

/**
 * Returns true when an enabled method is missing required collection data.
 * - TRANSFER requires alias
 * - MERCADOPAGO requires aliasMp OR paymentLink
 * - Other methods never show the warning
 */
export function isMissingRequired(config: Pick<BranchPaymentMethodConfig, 'method' | 'alias' | 'aliasMp' | 'paymentLink'>): boolean {
    if (config.method === OrderPaymentMethod.TRANSFER) {
        return !config.alias?.trim();
    }
    if (config.method === OrderPaymentMethod.MERCADOPAGO) {
        return !config.aliasMp?.trim() && !config.paymentLink?.trim();
    }
    return false;
}
