'use client';

import { useState } from 'react';

import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import type { PopoverDrawerProps } from '@/features/global/types/popover-drawer.types';
import {
    Drawer,
    DrawerClose,
    DrawerContent,
    DrawerDescription,
    DrawerHeader,
    DrawerTitle,
    DrawerTrigger,
} from '@/features/shadcn/components/ui/drawer';
import { Popover, PopoverContent, PopoverTrigger } from '@/features/shadcn/components/ui/popover';
import { cn } from '@/features/shadcn/utils/cn';

/**
 * Small panel anchored to its trigger on desktop (popover) and a bottom sheet on phones (drawer).
 * Renders a single tree, so there is only one trigger button in the page.
 */
function PopoverDrawer({
    trigger,
    title,
    description,
    closeLabel,
    children,
    contentClassName,
    align = 'end',
    side,
    open: openProp,
    onOpenChange,
    hideTitle = false,
    padded = true,
    portal = true,
    onOpenAutoFocus,
    onCloseAutoFocus,
}: PopoverDrawerProps) {
    const isMobile = useIsMobile();
    const [innerOpen, setInnerOpen] = useState(false);
    const open = openProp ?? innerOpen;

    const setOpen = (next: boolean) => {
        setInnerOpen(next);
        onOpenChange?.(next);
    };

    const content = typeof children === 'function' ? children(() => setOpen(false)) : children;

    if (isMobile) {
        return (
            <Drawer open={open} onOpenChange={setOpen}>
                <DrawerTrigger asChild>{trigger}</DrawerTrigger>
                <DrawerContent>
                    <DrawerHeader className={hideTitle ? 'sr-only' : 'pb-2'}>
                        <DrawerTitle>{title}</DrawerTitle>
                        {description && <DrawerDescription>{description}</DrawerDescription>}
                    </DrawerHeader>
                    <div className={cn(padded && 'px-4 pb-6')}>
                        {content}
                        {closeLabel && (
                            <DrawerClose asChild>
                                <Button variant="outline" className="mt-4 w-full">
                                    {closeLabel}
                                </Button>
                            </DrawerClose>
                        )}
                    </div>
                </DrawerContent>
            </Drawer>
        );
    }

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>{trigger}</PopoverTrigger>
            <PopoverContent
                className={cn('w-80 max-h-(--radix-popover-content-available-height) overflow-y-auto', padded ? 'p-3' : 'p-0', contentClassName)}
                align={align}
                side={side}
                portal={portal}
                onOpenAutoFocus={onOpenAutoFocus}
                onCloseAutoFocus={onCloseAutoFocus}
            >
                <h3 className={cn('text-sm font-semibold text-foreground', hideTitle ? 'sr-only' : description ? 'mb-0.5' : 'mb-2')}>{title}</h3>
                {description && (
                    <Text size="caption" className={hideTitle ? 'sr-only' : 'mb-3'}>{description}</Text>
                )}
                {content}
            </PopoverContent>
        </Popover>
    );
}

export { PopoverDrawer };
