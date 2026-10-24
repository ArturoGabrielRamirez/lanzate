'use client';

import { SurchargeType } from '@prisma/client';

import { NumberField } from '@/features/global/components/form';
import type { SurchargeFieldProps } from '@/features/stores/types/components';

export type { SurchargeFieldProps };

/** Reusable surcharge input: NumberField with a percentage / fixed amount dropdown cell. */
export function SurchargeField({
    isPercentage,
    value,
    label,
    percentageLabel,
    fixedLabel,
    typeAriaLabel,
    onTypeChange,
    onValueChange,
}: SurchargeFieldProps) {
    return (
        <NumberField
            label={label}
            value={value || null}
            controlledOnChange={(val) => onValueChange(val ?? 0)}
            min={0}
            max={isPercentage ? 100 : undefined}
            step={isPercentage ? 0.1 : 1}
            unitSelect={{
                position: 'start',
                value: isPercentage ? SurchargeType.PERCENTAGE : SurchargeType.FIXED,
                ariaLabel: typeAriaLabel,
                options: [
                    { value: SurchargeType.PERCENTAGE, label: percentageLabel, short: '%' },
                    { value: SurchargeType.FIXED, label: fixedLabel, short: '$' },
                ],
                onValueChange: (type) => onTypeChange(type as SurchargeType),
            }}
        />
    );
}
