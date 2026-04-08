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
        return found ?? { method, customKey: null, isEnabled: false, label: undefined, surchargeType: SurchargeType.PERCENTAGE, surchargeValue: 0 };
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
    };
}
