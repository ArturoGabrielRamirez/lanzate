'use client';

import { Check, ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/features/global/components/button/button';
import { FIELD_MENU_ITEM_RADIUS_CLASSNAME, FIELD_RADIUS_CLASSNAME } from '@/features/global/constants/form-field.constants';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import type { OptionSelectProps } from '@/features/global/types/option-select.types';
import {
    DropDrawer,
    DropDrawerContent,
    DropDrawerItem,
    DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer';
import { cn } from '@/features/shadcn/utils/cn';

/**
 * Button showing the current option that opens a menu with all the options (a bottom sheet on phones).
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
    const t = useTranslations('global.optionSelect');
    const isMobile = useIsMobile();
    const currentOption = options.find((option) => option.value === value) ?? options[0];

    return (
        <DropDrawer>
            <DropDrawerTrigger asChild>
                <Button
                    variant="outline"
                    size="field"
                    disabled={disabled}
                    aria-label={ariaLabel}
                    className={cn('w-full justify-between md:w-44', className)}
                >
                    <span className="truncate">{currentOption?.label}</span>
                    <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
                </Button>
            </DropDrawerTrigger>
            {/* menuClassName sizes the desktop menu; on phones the sheet always takes the full width. */}
            <DropDrawerContent
                title={ariaLabel ?? t('title')}
                description={t('description')}
                className={isMobile ? undefined : cn(FIELD_RADIUS_CLASSNAME, 'w-44', menuClassName)}
            >
                {options.map((option) => (
                    <DropDrawerItem
                        key={option.value}
                        onClick={() => onChange(option.value)}
                        icon={option.value === currentOption?.value ? <Check className="h-4 w-4" /> : undefined}
                        className={cn(FIELD_MENU_ITEM_RADIUS_CLASSNAME, option.value === currentOption?.value && 'bg-accent text-accent-foreground')}
                    >
                        {option.description ? (
                            <div>
                                <div className="font-medium">{option.label}</div>
                                <div className="text-xs text-muted-foreground">{option.description}</div>
                            </div>
                        ) : (
                            option.label
                        )}
                    </DropDrawerItem>
                ))}
            </DropDrawerContent>
        </DropDrawer>
    );
}

export { OptionSelect };
