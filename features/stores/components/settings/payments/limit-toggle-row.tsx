'use client';

import { SwitchField } from '@/features/global/components/form';
import { NumberField } from '@/features/global/components/form/number-field';
import type { LimitToggleRowProps } from '@/features/stores/types/components';

export function LimitToggleRow({
    label, description, enabled, value,
    onEnabledChange, onValueChange,
    isPending, tooltip, min = 0, step = 1,
}: LimitToggleRowProps) {
    return (
        <div className="flex flex-col gap-3">
            <SwitchField
                label={label}
                description={description}
                checked={enabled}
                onCheckedChange={onEnabledChange}
                disabled={isPending}
            />
            {enabled && (
                <NumberField
                    label={label}
                    hideLabel
                    value={value}
                    controlledOnChange={onValueChange}
                    tooltip={tooltip}
                    min={min}
                    step={step}
                    allowDecimals={step < 1}
                    disabled={isPending}
                />
            )}
        </div>
    );
}
