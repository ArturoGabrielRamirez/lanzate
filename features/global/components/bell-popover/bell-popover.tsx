'use client';

import { Bell } from 'lucide-react';

import { Badge } from '@/features/global/components/badge/badge';
import { Button } from '@/features/global/components/button/button';
import { PopoverDrawer } from '@/features/global/components/popover-drawer/popover-drawer';
import { COUNTER_BADGE_CLASSNAME } from '@/features/global/constants/badge.constants';
import type { BellPopoverProps } from '@/features/global/types/bell-popover.types';

/**
 * Notification bell with a counter badge. The button turns primary while there is something
 * pending, and opens the given content as a popover (desktop) or bottom sheet (phones).
 */
function BellPopover({ count, ariaLabel, title, description, closeLabel, children }: BellPopoverProps) {
    return (
        <PopoverDrawer
            title={title}
            description={description}
            closeLabel={closeLabel}
            trigger={
                <Button
                    variant={count > 0 ? 'default' : 'ghost'}
                    size="icon"
                    aria-label={ariaLabel}
                    noTooltip
                    className={count > 0 ? 'data-[state=open]:ring-2 data-[state=open]:ring-primary/70 data-[state=open]:ring-offset-1 data-[state=open]:ring-offset-background' : undefined}
                >
                    <div className="relative inline-flex">
                        <Bell className="h-5 w-5" aria-hidden="true" />
                        {count > 0 && (
                            <Badge shape="circle" variant="default" className={COUNTER_BADGE_CLASSNAME}>
                                {count > 99 ? '99+' : count}
                            </Badge>
                        )}
                    </div>
                </Button>
            }
        >
            {children}
        </PopoverDrawer>
    );
}

export { BellPopover };
