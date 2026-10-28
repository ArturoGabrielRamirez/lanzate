'use client';

import { formatDistanceToNow } from 'date-fns';
import { useTranslations } from 'next-intl';

import { Item } from '@/features/global/components/item/item';
import { NOTIFICATION_DISPLAY } from '@/features/notifications/constants/notification-display.constants';
import type { NotificationItem } from '@/features/notifications/types/notification.types';
import { formatNotificationMessage } from '@/features/notifications/utils/format-notification-message';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/features/shadcn/components/ui/tooltip';

export interface NotificationItemRowProps {
  item: NotificationItem;
  onMarkRead: (id: string) => void;
}

export function NotificationItemRow({ item, onMarkRead }: NotificationItemRowProps) {
  const tTypes = useTranslations('global.accountNotifications.types');
  const message = formatNotificationMessage(item.type, item.payload, tTypes);
  const isUnread = item.readAt === null;
  const storeName = item.storeId ? String(item.payload.storeName ?? '') || null : null;
  const display = NOTIFICATION_DISPLAY[item.type];
  const Icon = display?.icon;

  const relativeTime = formatDistanceToNow(item.createdAt, { addSuffix: true });
  const fullDate = item.createdAt.toLocaleString('es-AR', { dateStyle: 'long', timeStyle: 'short' });

  return (
    <Item
      variant={isUnread ? 'ghost' : 'outline'}
      hover="primary"
      rounded="none"
      padding="md"
      interactive={isUnread}
      onClick={isUnread ? () => onMarkRead(item.id) : undefined}
      className="w-full border-0 shadow-none"
      icon={Icon ? <Icon className="h-4 w-4" /> : undefined}
      iconVariant={display?.variant ?? 'default'}
      showStatusDot={isUnread}
      statusDotColor="info"
      label={message}
      description={storeName ?? undefined}
      suffix={
        <Tooltip>
          <TooltipTrigger asChild>
            <time
              dateTime={item.createdAt.toISOString()}
              className="shrink-0 whitespace-nowrap text-xs text-muted-foreground"
            >
              {relativeTime}
            </time>
          </TooltipTrigger>
          <TooltipContent><p>{fullDate}</p></TooltipContent>
        </Tooltip>
      }
    />
  );
}
