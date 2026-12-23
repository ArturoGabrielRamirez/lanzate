'use client';

import { useLocale, useTranslations } from 'next-intl';

import { Item } from '@/features/global/components/item/item';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/features/global/components/tooltip/tooltip';
import { Text } from '@/features/global/components/typography/text/text';
import { formatTimeAgo } from '@/features/global/utils/date-formatting';
import { NOTIFICATION_DISPLAY } from '@/features/notifications/constants/notification-display.constants';
import type { NotificationItemRowProps } from '@/features/notifications/types/notification.types';
import { formatNotificationMessage } from '@/features/notifications/utils/format-notification-message';
import { getNotificationHref } from '@/features/notifications/utils/get-notification-href';
import { useRouter } from '@/i18n/navigation';

export function NotificationItemRow({ item, onMarkRead }: NotificationItemRowProps) {
  const tTypes = useTranslations('global.accountNotifications.types');
  const locale = useLocale();
  const router = useRouter();
  const message = formatNotificationMessage(item.type, item.payload, tTypes);
  const isUnread = item.readAt === null;
  const href = getNotificationHref(item.type, item.payload);
  const storeName = item.storeId ? String(item.payload.storeName ?? '') || null : null;
  const display = NOTIFICATION_DISPLAY[item.type];
  const Icon = display?.icon;

  const relativeTime = formatTimeAgo(item.createdAt, locale);
  const fullDate = item.createdAt.toLocaleString(locale, { dateStyle: 'long', timeStyle: 'short' });

  return (
    <Item
      variant={isUnread ? 'ghost' : 'outline'}
      hover="primary"
      rounded="none"
      padding="md"
      interactive={isUnread || href !== null}
      onClick={
        isUnread || href
          ? () => {
              if (isUnread) onMarkRead(item.id);
              if (href) router.push(href);
            }
          : undefined
      }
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
          <TooltipContent><Text size="inherit" tone="inherit">{fullDate}</Text></TooltipContent>
        </Tooltip>
      }
    />
  );
}
