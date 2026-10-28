'use client';

import type { NotificationListRowProps } from '@/features/global/types/bell-popover.types';
import { cn } from '@/features/shadcn/utils/cn';

/** Row of a notification list: unread dot, message and date, pressed to mark it as read. */
function NotificationListRow({ message, dateLabel, isUnread, onClick, meta }: NotificationListRowProps) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={cn(
                'flex w-full items-start gap-2 rounded-md px-1 py-2.5 text-left transition-colors',
                isUnread ? 'bg-primary/5 hover:bg-primary/10' : 'hover:bg-muted/50',
            )}
        >
            <span
                className={cn('mt-1.5 h-2 w-2 shrink-0', isUnread && 'rounded-full bg-primary')}
                aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
                <p className={cn('text-sm leading-snug', isUnread ? 'font-medium text-foreground' : 'text-muted-foreground')}>
                    {message}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                    {meta && <span className="font-medium">{meta} · </span>}
                    {dateLabel}
                </p>
            </div>
        </button>
    );
}

export { NotificationListRow };
