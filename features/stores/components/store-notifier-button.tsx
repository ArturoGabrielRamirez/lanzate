'use client';

import { CalendarX2, CircleDollarSign, PackageOpen, ShoppingBag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '@/features/global/components/button/button';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import { markNotificationReadAction } from '@/features/notifications/actions/mark-notification-read.action';
import { BellWithBadge } from '@/features/notifications/components/bell-with-badge';
import type { NotificationItem } from '@/features/notifications/types/notification.types';
import { formatNotificationMessage } from '@/features/notifications/utils/format-notification-message';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/features/shadcn/components/ui/drawer';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/features/shadcn/components/ui/popover';
import { cn } from '@/features/shadcn/utils/cn';
import type { StoreNotificationsData } from '@/features/stores/types';
import type { StoreNotifierButtonProps } from '@/features/stores/types/components';
import { Link } from '@/i18n/navigation';

function EventRow({ item, onMarkRead }: { item: NotificationItem; onMarkRead: (id: string) => void }) {
  const tTypes = useTranslations('global.accountNotifications.types');
  const message = formatNotificationMessage(item.type, item.payload, tTypes);
  const isUnread = item.readAt === null;

  return (
    <button
      type="button"
      onClick={() => isUnread && onMarkRead(item.id)}
      className={cn(
        'flex items-start gap-2 py-2.5 px-1 w-full text-left rounded-md transition-colors',
        isUnread ? 'bg-primary/5 hover:bg-primary/10' : 'hover:bg-muted/50',
      )}
    >
      {isUnread && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />}
      {!isUnread && <span className="mt-1.5 h-2 w-2 shrink-0" aria-hidden="true" />}
      <div className="flex-1 min-w-0">
        <p className={cn('text-sm leading-snug', isUnread ? 'text-foreground font-medium' : 'text-muted-foreground')}>
          {message}
        </p>
        <p className="text-xs text-muted-foreground mt-0.5">
          {item.createdAt.toLocaleDateString('es-AR', { day: '2-digit', month: 'short' })}
        </p>
      </div>
    </button>
  );
}

function NotificationsPanel({
  notificationsData,
  events,
  onMarkRead,
  subdomain,
  onClose,
}: {
  notificationsData: StoreNotificationsData;
  events: NotificationItem[];
  onMarkRead: (id: string) => void;
  subdomain: string;
  onClose: () => void;
}) {
  const t = useTranslations('store.notifications');
  const { nearExpiryCount, expiredCount, pendingCreditCount, openOrderCount } = notificationsData;
  const expiryHref = `/stores/${subdomain}/products/expiry` as const;
  const ordersHref = `/stores/${subdomain}/orders` as const;

  const hasGaugeAlerts = nearExpiryCount > 0 || expiredCount > 0 || pendingCreditCount > 0 || openOrderCount > 0;
  const hasEvents = events.length > 0;

  if (!hasGaugeAlerts && !hasEvents) {
    return (
      <p className="text-sm text-muted-foreground text-center py-4">{t('empty')}</p>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      {hasGaugeAlerts && (
        <div className="flex flex-col divide-y divide-border">
          {expiredCount > 0 && (
            <Link
              href={expiryHref}
              onClick={onClose}
              className="flex items-center gap-3 py-2.5 px-1 rounded-md hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-center justify-center w-8 h-8 rounded-md bg-destructive/10 shrink-0">
                <CalendarX2 className="h-4 w-4 text-destructive" />
              </div>
              <span className="text-sm text-destructive font-medium flex-1">
                {t('expired', { count: expiredCount })}
              </span>
            </Link>
          )}
          {nearExpiryCount > 0 && (
            <Link
              href={expiryHref}
              onClick={onClose}
              className="flex items-center gap-3 py-2.5 px-1 rounded-md hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-center justify-center w-8 h-8 rounded-md bg-amber-500/10 shrink-0">
                <PackageOpen className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              </div>
              <span className="text-sm text-foreground flex-1">
                {t('nearExpiry', { count: nearExpiryCount })}
              </span>
            </Link>
          )}
          {pendingCreditCount > 0 && (
            <Link
              href={expiryHref}
              onClick={onClose}
              className="flex items-center gap-3 py-2.5 px-1 rounded-md hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-center justify-center w-8 h-8 rounded-md bg-violet-500/10 shrink-0">
                <CircleDollarSign className="h-4 w-4 text-violet-600 dark:text-violet-400" />
              </div>
              <span className="text-sm text-foreground flex-1">
                {t('pendingCredit', { count: pendingCreditCount })}
              </span>
            </Link>
          )}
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

      {hasGaugeAlerts && hasEvents && <div className="h-px bg-border my-1" aria-hidden="true" />}

      {hasEvents && (
        <div className="flex flex-col gap-0.5">
          <h4 className="text-xs font-medium text-muted-foreground px-1 pt-1">{t('recentActivity')}</h4>
          <div className="flex flex-col divide-y divide-border">
            {events.map((item) => (
              <EventRow key={item.id} item={item} onMarkRead={onMarkRead} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function StoreNotifierButton({ notificationsData, subdomain }: StoreNotifierButtonProps) {
  const t = useTranslations('store.notifications');
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [events, setEvents] = useState(notificationsData.recentEvents);

  const gaugeTotal =
    notificationsData.nearExpiryCount +
    notificationsData.expiredCount +
    notificationsData.pendingCreditCount +
    notificationsData.openOrderCount;
  const unreadEventCount = events.filter((e) => e.readAt === null).length;
  const totalCount = gaugeTotal + unreadEventCount;

  const handleMarkRead = (id: string) => {
    const target = events.find((e) => e.id === id);
    if (!target || target.readAt !== null) return;

    setEvents((prev) => prev.map((e) => (e.id === id ? { ...e, readAt: new Date() } : e)));
    markNotificationReadAction(id).catch((e) => console.error('[StoreNotifierButton] mark read error:', e));
  };

  const ariaLabel = totalCount > 0
    ? t('ariaLabelWithCount', { count: totalCount })
    : t('ariaLabel');
  const triggerVariant = totalCount > 0 ? 'default' : 'ghost';

  if (isMobile) {
    return (
      <Drawer open={drawerOpen} onOpenChange={setDrawerOpen}>
        <DrawerTrigger asChild>
          <Button variant={triggerVariant} size="icon" aria-label={ariaLabel} noTooltip>
            <BellWithBadge count={totalCount} />
          </Button>
        </DrawerTrigger>
        <DrawerContent>
          <DrawerHeader className="pb-2">
            <DrawerTitle>{t('title')}</DrawerTitle>
          </DrawerHeader>
          <div className="px-4 pb-6">
            <NotificationsPanel
              notificationsData={notificationsData}
              events={events}
              onMarkRead={handleMarkRead}
              subdomain={subdomain}
              onClose={() => setDrawerOpen(false)}
            />
            <DrawerClose asChild>
              <Button variant="outline" className="w-full mt-4">{t('close')}</Button>
            </DrawerClose>
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant={triggerVariant}
          size="icon"
          aria-label={ariaLabel}
          noTooltip
          className={cn(
            open && totalCount > 0 && 'ring-2 ring-primary/70 ring-offset-1 ring-offset-background',
          )}
        >
          <BellWithBadge count={totalCount} />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-3" align="end">
        <h3 className="text-sm font-semibold mb-2 text-foreground">{t('title')}</h3>
        <NotificationsPanel
          notificationsData={notificationsData}
          events={events}
          onMarkRead={handleMarkRead}
          subdomain={subdomain}
          onClose={() => setOpen(false)}
        />
      </PopoverContent>
    </Popover>
  );
}
