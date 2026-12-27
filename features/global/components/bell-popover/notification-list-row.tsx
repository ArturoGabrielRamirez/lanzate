'use client';

import { Button } from '@/features/global/components/button/button';
import type { NotificationListRowProps } from '@/features/global/types/bell-popover.types';
import { cn } from '@/features/shadcn/utils/cn';

/** Row of a notification list: unread dot, message and date, pressed to mark it as read. */
function NotificationListRow({ message, dateLabel, isUnread, onClick, meta }: NotificationListRowProps) {
    return (
        // An unread notification is tinted, a read one stays quiet
        <Button type="button" variant={isUnread ? 'secondary' : 'ghost'} size="row" onClick={onClick}>
            <span className="flex w-full items-start gap-2">
                <span
                    className={cn('mt-1.5 h-2 w-2 shrink-0', isUnread && 'rounded-full bg-primary')}
                    aria-hidden="true"
                />
                <span className="min-w-0 flex-1">
                    <span className={cn('block text-sm leading-snug', isUnread ? 'font-medium text-foreground' : 'text-muted-foreground')}>
                        {message}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                        {meta && <span className="font-medium">{meta} · </span>}
                        {dateLabel}
                    </span>
                </span>
            </span>
        </Button>
    );
}

export { NotificationListRow };
