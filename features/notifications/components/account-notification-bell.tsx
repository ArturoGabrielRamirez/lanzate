'use client';

import { CheckCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';

import { BellPopover } from '@/features/global/components/bell-popover/bell-popover';
import { NotificationListRow } from '@/features/global/components/bell-popover/notification-list-row';
import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';
import { markNotificationReadAction } from '@/features/notifications/actions/mark-notification-read.action';
import { markNotificationsReadAction } from '@/features/notifications/actions/mark-notifications-read.action';
import type { AccountNotificationBellProps, NotificationItem, NotificationsData } from '@/features/notifications/types/notification.types';
import { formatNotificationMessage } from '@/features/notifications/utils/format-notification-message';
import { Link, useRouter } from '@/i18n/navigation';

function NotificationRow({ item, onMarkRead }: { item: NotificationItem; onMarkRead: (id: string) => void }) {
  const tTypes = useTranslations('global.accountNotifications.types');
  const isUnread = item.readAt === null;

  return (
    <NotificationListRow
      message={formatNotificationMessage(item.type, item.payload, tTypes)}
      dateLabel={item.createdAt.toLocaleDateString('es-AR', { day: '2-digit', month: 'short' })}
      isUnread={isUnread}
      onClick={() => isUnread && onMarkRead(item.id)}
      meta={item.storeId ? String(item.payload.storeName ?? '') : null}
    />
  );
}

function NotificationsPanel({
  data,
  onDataChange,
  onClose,
  t,
}: {
  data: NotificationsData;
  onDataChange: (data: NotificationsData) => void;
  onClose: () => void;
  t: ReturnType<typeof useTranslations<'global.accountNotifications'>>;
}) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const handleMarkAllRead = () => {
    onDataChange({
      unreadCount: 0,
      items: data.items.map((item) => ({ ...item, readAt: item.readAt ?? new Date() })),
    });
    startTransition(async () => {
      await markNotificationsReadAction();
      router.refresh();
    });
  };

  const handleMarkRead = (id: string) => {
    const target = data.items.find((item) => item.id === id);
    if (!target || target.readAt !== null) return;

    onDataChange({
      unreadCount: Math.max(0, data.unreadCount - 1),
      items: data.items.map((item) => (item.id === id ? { ...item, readAt: new Date() } : item)),
    });
    startTransition(async () => {
      await markNotificationReadAction(id);
      router.refresh();
    });
  };

  if (data.items.length === 0) {
    return <Text size="xs" align="center" className="py-4">{t('empty')}</Text>;
  }

  return (
    <div>
      {data.unreadCount > 0 && (
        <div className="flex justify-end mb-1">
          <Button
            variant="ghost"
            size="xs"
            onClick={handleMarkAllRead}
            disabled={isPending}
            className="text-xs text-muted-foreground gap-1"
          >
            <CheckCheck className="h-3 w-3" />
            {t('markAllRead')}
          </Button>
        </div>
      )}
      <div className="divide-y divide-border">
        {data.items.map((item) => (
          <NotificationRow key={item.id} item={item} onMarkRead={handleMarkRead} />
        ))}
      </div>
      <div className="mt-2 text-center">
        <Link href="/notifications" onClick={onClose} className="text-xs text-primary hover:underline">
          {t('viewAll')}
        </Link>
      </div>
    </div>
  );
}

export function AccountNotificationBell({ data: initialData }: AccountNotificationBellProps) {
  const [data, setData] = useState(initialData);
  const t = useTranslations('global.accountNotifications');
  const ariaLabel = data.unreadCount > 0
    ? t('ariaLabelWithCount', { count: data.unreadCount })
    : t('ariaLabel');

  return (
    <BellPopover count={data.unreadCount} ariaLabel={ariaLabel} title={t('title')} description={t('description')} closeLabel={t('close')}>
      {(close) => <NotificationsPanel data={data} onDataChange={setData} onClose={close} t={t} />}
    </BellPopover>
  );
}
