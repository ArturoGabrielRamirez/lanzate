import { OrderPaymentMethod, SurchargeType } from '@prisma/client';

import { FIXED_METHODS, PAYMENT_METHOD_VALIDATION_KEYS } from '@/features/stores/constants/branch-payment-methods.constants';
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

type CollectionDataFields = Pick<BranchPaymentMethodConfig, 'method' | 'customKey' | 'alias' | 'cbu' | 'aliasMp' | 'paymentLink' | 'qrImageUrl'>;

/** True when the method carries any data a buyer can pay to (alias, CBU, MP alias, link or QR). */
export function hasCollectionData(config: CollectionDataFields): boolean {
    return [config.alias, config.cbu, config.aliasMp, config.paymentLink, config.qrImageUrl].some((value) => !!value?.trim());
}

/**
 * What an enabled method is missing to be payable (M21), as a validation
 * message key — or null when it can be charged. The same rule backs the
 * server check (updateBranchPaymentMethodsAction) and the form's warning, so
 * the two never disagree.
 * - TRANSFER needs an alias or a CBU.
 * - MERCADOPAGO needs the store's MP connection, or an MP alias, payment link
 *   or uploaded QR to charge it by hand in the POS. `isMpConnected` undefined
 *   (not known yet) gives it the benefit of the doubt.
 * - Custom (OTHER) and the rest never need collection data.
 */
export function getMissingCollectionData(
    config: CollectionDataFields,
    { isMpConnected }: { isMpConnected?: boolean } = {}
): string | null {
    if (config.customKey) return null;
    if (config.method === OrderPaymentMethod.TRANSFER) {
        return config.alias?.trim() || config.cbu?.trim() ? null : PAYMENT_METHOD_VALIDATION_KEYS.TRANSFER_DATA_REQUIRED;
    }
    if (config.method === OrderPaymentMethod.MERCADOPAGO) {
        const hasManualData = !!(config.aliasMp?.trim() || config.paymentLink?.trim() || config.qrImageUrl?.trim());
        return isMpConnected !== false || hasManualData ? null : PAYMENT_METHOD_VALIDATION_KEYS.MERCADOPAGO_DATA_REQUIRED;
    }
    return null;
}

/**
 * True when an enabled method still lacks the collection data it shows in the
 * POS — the "falta configurar" badge. Stricter than getMissingCollectionData
 * for Mercado Pago: a connected store without an MP alias, link or QR can still
 * be charged (dynamic QR), but the badge keeps nudging for the manual data.
 */
export function isMissingRequired(config: CollectionDataFields): boolean {
    if (config.customKey) return false;
    if (config.method === OrderPaymentMethod.MERCADOPAGO) {
        return getMissingCollectionData(config, { isMpConnected: false }) !== null;
    }
    return getMissingCollectionData(config) !== null;
}
