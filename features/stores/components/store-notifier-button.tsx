'use client';

import { CalendarX2, CircleDollarSign, PackageOpen, ShoppingBag, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { BellPopover } from '@/features/global/components/bell-popover/bell-popover';
import { NotificationListRow } from '@/features/global/components/bell-popover/notification-list-row';
import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';
import { markNotificationReadAction } from '@/features/notifications/actions/mark-notification-read.action';
import type { NotificationItem } from '@/features/notifications/types/notification.types';
import { formatNotificationMessage } from '@/features/notifications/utils/format-notification-message';
import { ProductNotSellableBadge } from '@/features/product-expiry/components/product-not-sellable-badge';
import { cn } from '@/features/shadcn/utils/cn';
import { dismissStoreAlertAction } from '@/features/stores/actions/dismiss-store-alert.action';
import type { StoreAlertItem, StoreNotificationsData } from '@/features/stores/types';
import type { StoreNotifierButtonProps } from '@/features/stores/types/components';
import { Link } from '@/i18n/navigation';

const ALERT_ICONS: Record<StoreAlertItem['alertType'], typeof CalendarX2> = {
  EXPIRED: CalendarX2,
  NEAR_EXPIRY: PackageOpen,
  PENDING_CREDIT: CircleDollarSign,
};

const ALERT_ICON_BG: Record<StoreAlertItem['alertType'], string> = {
  EXPIRED: 'bg-destructive/10 text-destructive',
  NEAR_EXPIRY: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  PENDING_CREDIT: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
};

function AlertItemRow({
  item,
  subdomain,
  onDismiss,
  onClose,
}: {
  item: StoreAlertItem;
  subdomain: string;
  onDismiss: (item: StoreAlertItem) => void;
  onClose: () => void;
}) {
  const t = useTranslations('store.notifications.alertItem');
  const Icon = ALERT_ICONS[item.alertType];
  const expiryHref = `/stores/${subdomain}/products/expiry` as const;
  // timeZone: 'UTC' prevents the UTC-midnight date from shifting back one day in local timezones
  const date = item.expiryDate.toLocaleDateString('es-AR', { day: '2-digit', month: 'short', timeZone: 'UTC' });

  return (
    <div className="flex items-center gap-1">
      <Link
        href={expiryHref}
        onClick={onClose}
        className="flex-1 flex items-center gap-3 py-2 px-1 rounded-md hover:bg-muted/50 transition-colors min-w-0"
      >
        <div className={cn('flex items-center justify-center w-8 h-8 rounded-md shrink-0', ALERT_ICON_BG[item.alertType])}>
          <Icon className="h-4 w-4" />
        </div>
        <span className="text-sm text-foreground flex-1 truncate">
          {t(item.alertType, { productName: item.productName, date })}
        </span>
        <ProductNotSellableBadge status={item.productStatus} />
      </Link>
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={t('dismiss')}
        tooltip={t('dismiss')}
        onClick={() => onDismiss(item)}
        className="shrink-0 text-muted-foreground"
      >
        <X className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}

function EventRow({ item, onMarkRead }: { item: NotificationItem; onMarkRead: (id: string) => void }) {
  const tTypes = useTranslations('global.accountNotifications.types');
  const isUnread = item.readAt === null;

  return (
    <NotificationListRow
      message={formatNotificationMessage(item.type, item.payload, tTypes)}
      dateLabel={item.createdAt.toLocaleDateString('es-AR', { day: '2-digit', month: 'short' })}
      isUnread={isUnread}
      onClick={() => isUnread && onMarkRead(item.id)}
    />
  );
}

function NotificationsPanel({
  notificationsData,
  alertItems,
  events,
  onDismissAlert,
  onMarkReadEvent,
  subdomain,
  onClose,
}: {
  notificationsData: StoreNotificationsData;
  alertItems: StoreAlertItem[];
  events: NotificationItem[];
  onDismissAlert: (item: StoreAlertItem) => void;
  onMarkReadEvent: (id: string) => void;
  subdomain: string;
  onClose: () => void;
}) {
  const t = useTranslations('store.notifications');
  const { openOrderCount } = notificationsData;
  const ordersHref = `/stores/${subdomain}/orders` as const;

  const hasAlerts = alertItems.length > 0 || openOrderCount > 0;
  const hasEvents = events.length > 0;

  if (!hasAlerts && !hasEvents) {
    return (
      <Text size="xs" align="center" className="py-4">{t('empty')}</Text>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      {hasAlerts && (
        <div className="flex flex-col divide-y divide-border">
          {alertItems.map((item) => (
            <AlertItemRow key={`${item.id}:${item.alertType}`} item={item} subdomain={subdomain} onDismiss={onDismissAlert} onClose={onClose} />
          ))}
          {openOrderCount > 0 && (
            <Link
              href={ordersHref}
              onClick={onClose}
              className="flex items-center gap-3 py-2.5 px-1 rounded-md hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-center justify-center w-8 h-8 rounded-md bg-primary/10 shrink-0">
                <ShoppingBag className="h-4 w-4 text-primary" />
              </div>
              <span className="text-sm text-foreground flex-1">
                {t('openOrders', { count: openOrderCount })}
              </span>
            </Link>
          )}
        </div>
      )}

      {hasAlerts && hasEvents && <div className="h-px bg-border my-1" aria-hidden="true" />}

      {hasEvents && (
        <div className="flex flex-col gap-0.5">
          <h4 className="text-xs font-medium text-muted-foreground px-1 pt-1">{t('recentActivity')}</h4>
          <div className="flex flex-col divide-y divide-border">
            {events.map((item) => (
              <EventRow key={item.id} item={item} onMarkRead={onMarkReadEvent} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function StoreNotifierButton({ notificationsData, subdomain, storeId }: StoreNotifierButtonProps) {
  const t = useTranslations('store.notifications');
  const [alertItems, setAlertItems] = useState(notificationsData.alertItems);
  const [events, setEvents] = useState(notificationsData.recentEvents);

  const unreadEventCount = events.filter((e) => e.readAt === null).length;
  const totalCount = alertItems.length + notificationsData.openOrderCount + unreadEventCount;

  const handleDismissAlert = (item: StoreAlertItem) => {
    setAlertItems((prev) => prev.filter((i) => !(i.id === item.id && i.alertType === item.alertType)));
    dismissStoreAlertAction(storeId, item.id, item.alertType)
      .catch((e) => console.error('[StoreNotifierButton] dismiss error:', e));
  };

  const handleMarkReadEvent = (id: string) => {
    const target = events.find((e) => e.id === id);
    if (!target || target.readAt !== null) return;

    setEvents((prev) => prev.map((e) => (e.id === id ? { ...e, readAt: new Date() } : e)));
    markNotificationReadAction(id).catch((e) => console.error('[StoreNotifierButton] mark read error:', e));
  };

  const ariaLabel = totalCount > 0
    ? t('ariaLabelWithCount', { count: totalCount })
    : t('ariaLabel');

  return (
    <BellPopover count={totalCount} ariaLabel={ariaLabel} title={t('title')} description={t('description')} closeLabel={t('close')}>
      {(close) => (
        <NotificationsPanel
          notificationsData={notificationsData}
          alertItems={alertItems}
          events={events}
          onDismissAlert={handleDismissAlert}
          onMarkReadEvent={handleMarkReadEvent}
          subdomain={subdomain}
          onClose={close}
        />
      )}
    </BellPopover>
  );
}
