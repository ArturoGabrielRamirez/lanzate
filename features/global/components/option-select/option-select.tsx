'use client';

import { ChevronDown } from 'lucide-react';

import { Button } from '@/features/global/components/button/button';
import type { OptionSelectProps } from '@/features/global/types/option-select.types';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/features/shadcn/components/ui/dropdown-menu';
import { cn } from '@/features/shadcn/utils/cn';

/**
 * Button showing the current option that opens a menu with all the options.
 * The first option is used when `value` matches none of them (usually the "All" option).
 * It is a filter-row control (`Button size="field"`): 36px with the fields' radius.
 */
function OptionSelect({
    value,
    onChange,
    options,
    className,
    menuClassName,
    disabled,
    'aria-label': ariaLabel,
}: OptionSelectProps) {
    const currentOption = options.find((option) => option.value === value) ?? options[0];

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild disabled={disabled}>
                <Button
                    variant="outline"
                    size="field"
                    aria-label={ariaLabel}
                    className={cn('w-full justify-between md:w-44', className)}
                >
                    <span className="truncate">{currentOption?.label}</span>
                    <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className={cn('w-44', menuClassName)}>
                {options.map((option) => (
                    <DropdownMenuItem
                        key={option.value}
                        onClick={() => onChange(option.value)}
                        className={cn(value === option.value && 'bg-accent text-accent-foreground')}
                    >
                        {option.description ? (
                            <div>
                                <div className="font-medium">{option.label}</div>
                                <div className="text-xs text-muted-foreground">{option.description}</div>
                            </div>
                        ) : (
                            option.label
                        )}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export { OptionSelect };
