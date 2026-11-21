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
 */
function OptionSelect({ value, onChange, options, className }: OptionSelectProps) {
    const currentOption = options.find((option) => option.value === value) ?? options[0];

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="outline" size="lg" className={cn('w-full justify-between md:w-44', className)}>
                    <span className="truncate">{currentOption?.label}</span>
                    <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
                {options.map((option) => (
                    <DropdownMenuItem
                        key={option.value}
                        onClick={() => onChange(option.value)}
                        className={cn(value === option.value && 'bg-accent text-accent-foreground')}
                    >
                        {option.label}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export { OptionSelect };
