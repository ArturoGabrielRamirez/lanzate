'use client';

import { useState } from 'react';

import { Button } from '@/features/global/components/button/button';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import type { PopoverDrawerProps } from '@/features/global/types/popover-drawer.types';
import {
    Drawer,
    DrawerClose,
    DrawerContent,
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
function PopoverDrawer({ trigger, title, closeLabel, children, contentClassName, align = 'end' }: PopoverDrawerProps) {
    const isMobile = useIsMobile();
    const [open, setOpen] = useState(false);

    const content = typeof children === 'function' ? children(() => setOpen(false)) : children;

    if (isMobile) {
        return (
            <Drawer open={open} onOpenChange={setOpen}>
                <DrawerTrigger asChild>{trigger}</DrawerTrigger>
                <DrawerContent>
                    <DrawerHeader className="pb-2">
                        <DrawerTitle>{title}</DrawerTitle>
                    </DrawerHeader>
                    <div className="px-4 pb-6">
                        {content}
                        <DrawerClose asChild>
                            <Button variant="outline" className="mt-4 w-full">
                                {closeLabel}
                            </Button>
                        </DrawerClose>
                    </div>
                </DrawerContent>
            </Drawer>
        );
    }

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>{trigger}</PopoverTrigger>
            <PopoverContent className={cn('w-80 p-3', contentClassName)} align={align}>
                <h3 className="mb-2 text-sm font-semibold text-foreground">{title}</h3>
                {content}
            </PopoverContent>
        </Popover>
    );
}

export { PopoverDrawer };
