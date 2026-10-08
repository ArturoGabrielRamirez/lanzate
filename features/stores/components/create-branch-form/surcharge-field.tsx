'use client';

import { SurchargeType } from '@prisma/client';
import { ChevronDown } from 'lucide-react';

import { NumberField } from '@/features/global/components/form';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/features/shadcn/components/ui/dropdown-menu';
import type { SurchargeFieldProps } from '@/features/stores/types/components';

export type { SurchargeFieldProps };

/** Reusable surcharge input: NumberField with dropdown type selector as prefix. */
export function SurchargeField({
    isPercentage,
    value,
    label,
    percentageLabel,
    fixedLabel,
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
            prefix={
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <button
                            type="button"
                            className="flex items-center gap-0.5 font-mono hover:text-foreground transition-colors"
                        >
                            {isPercentage ? '%' : '$'}
                            <ChevronDown className="!size-3" />
                        </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start">
                        <DropdownMenuItem onSelect={() => onTypeChange(SurchargeType.PERCENTAGE)}>
                            {percentageLabel}
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => onTypeChange(SurchargeType.FIXED)}>
                            {fixedLabel}
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            }
        />
    );
}
