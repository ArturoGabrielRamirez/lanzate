import { OrderPaymentMethod } from '@prisma/client';
import { Banknote, Building2, Coins, CreditCard, UserCheck } from 'lucide-react';
import { SiMercadopago } from 'react-icons/si';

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

// Fixed methods shown in order (OTHER excluded — handled separately as custom)
export const FIXED_METHODS: OrderPaymentMethod[] = [
    OrderPaymentMethod.CASH,
    OrderPaymentMethod.CARD,
    OrderPaymentMethod.TRANSFER,
    OrderPaymentMethod.MERCADOPAGO,
    OrderPaymentMethod.ACCOUNT,
];

export const PAYMENT_METHOD_VALIDATION_KEYS = {
    METHOD_REQUIRED: 'validation.branchPaymentMethod.method.required',
    METHOD_INVALID: 'validation.branchPaymentMethod.method.invalid',
    IS_ENABLED_REQUIRED: 'validation.branchPaymentMethod.isEnabled.required',
    LABEL_MAX: 'validation.branchPaymentMethod.label.max',
    SURCHARGE_TYPE_INVALID: 'validation.branchPaymentMethod.surchargeType.invalid',
    SURCHARGE_VALUE_MIN: 'validation.branchPaymentMethod.surchargeValue.min',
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
} as const;
