import { OrderPaymentMethod } from '@prisma/client';
import { Banknote, Building2, Coins, CreditCard, UserCheck } from 'lucide-react';
import { SiMercadopago } from 'react-icons/si';

import { ACCOUNT_PAYMENT_AVAILABLE } from '@/features/sales/constants/payment-methods';

import type { LucideIcon } from 'lucide-react';
import type { IconType } from 'react-icons';

export type MethodMeta = { Icon: LucideIcon | IconType; className: string };

export const METHOD_META: Record<OrderPaymentMethod, MethodMeta> = {
    [OrderPaymentMethod.CASH]: { Icon: Banknote, className: 'text-emerald-500' },
    [OrderPaymentMethod.CARD]: { Icon: CreditCard, className: 'text-violet-500' },
    [OrderPaymentMethod.TRANSFER]: { Icon: Building2, className: 'text-blue-500' },
    [OrderPaymentMethod.MERCADOPAGO]: { Icon: SiMercadopago, className: 'text-sky-400' },
    [OrderPaymentMethod.ACCOUNT]: { Icon: UserCheck, className: 'text-amber-500' },
    [OrderPaymentMethod.OTHER]: { Icon: Coins, className: 'text-yellow-500' },
};

// Fixed methods shown in order (OTHER excluded — handled separately as custom;
// ACCOUNT only while cuenta corriente isn't paused, see ACCOUNT_PAYMENT_AVAILABLE)
export const FIXED_METHODS: OrderPaymentMethod[] = [
    OrderPaymentMethod.CASH,
    OrderPaymentMethod.CARD,
    OrderPaymentMethod.TRANSFER,
    OrderPaymentMethod.MERCADOPAGO,
    ...(ACCOUNT_PAYMENT_AVAILABLE ? [OrderPaymentMethod.ACCOUNT] : []),
];

/** A percentage surcharge cannot go above 100 %. */
export const MAX_SURCHARGE_PERCENTAGE = 100;

export const PAYMENT_METHOD_VALIDATION_KEYS = {
    METHOD_REQUIRED: 'validation.branchPaymentMethod.method.required',
    METHOD_INVALID: 'validation.branchPaymentMethod.method.invalid',
    IS_ENABLED_REQUIRED: 'validation.branchPaymentMethod.isEnabled.required',
    LABEL_MAX: 'validation.branchPaymentMethod.label.max',
    SURCHARGE_TYPE_INVALID: 'validation.branchPaymentMethod.surchargeType.invalid',
    SURCHARGE_VALUE_MIN: 'validation.branchPaymentMethod.surchargeValue.min',
    SURCHARGE_VALUE_MAX_PERCENTAGE: 'validation.branchPaymentMethod.surchargeValue.maxPercentage',
    SURCHARGE_VALUE_REQUIRED: 'validation.branchPaymentMethod.surchargeValue.required',
    BRANCH_ID_REQUIRED: 'validation.branchPaymentMethod.branchId.required',
    STORE_ID_REQUIRED: 'validation.branchPaymentMethod.storeId.required',
    METHODS_REQUIRED: 'validation.branchPaymentMethod.methods.required',
    // Collection data field max-length keys
    ALIAS_MAX: 'validation.branchPaymentMethod.alias.max',
    CBU_MAX: 'validation.branchPaymentMethod.cbu.max',
    BANK_MAX: 'validation.branchPaymentMethod.bank.max',
    ACCOUNT_HOLDER_MAX: 'validation.branchPaymentMethod.accountHolder.max',
    CUIT_MAX: 'validation.branchPaymentMethod.cuit.max',
    ALIAS_MP_MAX: 'validation.branchPaymentMethod.aliasMp.max',
    PAYMENT_LINK_MAX: 'validation.branchPaymentMethod.paymentLink.max',
    INTERNAL_NOTE_MAX: 'validation.branchPaymentMethod.internalNote.max',
    // Advanced fields (payment-methods-advanced spec)
    CARD_BRANDS_INVALID: 'validation.branchPaymentMethod.cardBrands.invalid',
    QR_IMAGE_URL_MAX: 'validation.branchPaymentMethod.qrImageUrl.max',
    POS_SHOW_COLLECTION_CARD_REQUIRED: 'validation.branchPaymentMethod.posShowCollectionCard.required',
    POS_SHOW_SHARE_BUTTONS_REQUIRED: 'validation.branchPaymentMethod.posShowShareButtons.required',
    POS_SHOW_QR_REQUIRED: 'validation.branchPaymentMethod.posShowQr.required',
    POS_SHOW_BRANDS_REQUIRED: 'validation.branchPaymentMethod.posShowBrands.required',
    // Payable configuration (M21)
    TRANSFER_DATA_REQUIRED: 'validation.branchPaymentMethod.transfer.dataRequired',
    MERCADOPAGO_DATA_REQUIRED: 'validation.branchPaymentMethod.mercadopago.dataRequired',
    DUPLICATE_METHOD: 'validation.branchPaymentMethod.methods.duplicate',
} as const;

/**
 * Supported card brand identifiers for the CARD payment method.
 */
export type CardBrand = 'VISA' | 'MASTERCARD' | 'AMEX' | 'NARANJA';

export const CARD_BRANDS: CardBrand[] = ['VISA', 'MASTERCARD', 'AMEX', 'NARANJA'];
