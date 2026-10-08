'use client';

import { NumberField } from '@/features/global/components/form/number-field';
import { Text } from '@/features/global/components/typography/text/text';
import { Switch } from '@/features/shadcn/components/ui/switch';
import type { LimitToggleRowProps } from '@/features/stores/types/components';

export function LimitToggleRow({
    label, description, enabled, value,
    onEnabledChange, onValueChange,
    isPending, tooltip, min = 0, step = 1,
}: LimitToggleRowProps) {
    return (
        <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                    <Text size="sm" className="font-medium">{label}</Text>
                    <Text size="xs" className="text-muted-foreground">{description}</Text>
                </div>
                <Switch
                    checked={enabled}
                    onCheckedChange={onEnabledChange}
                    disabled={isPending}
                />
            </div>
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
