'use client';

import { CheckCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';

import { Button } from '@/features/global/components/button/button';
import { markNotificationReadAction } from '@/features/notifications/actions/mark-notification-read.action';
import { markNotificationsReadAction } from '@/features/notifications/actions/mark-notifications-read.action';
import { BellWithBadge } from '@/features/notifications/components/bell-with-badge';
import type { AccountNotificationBellProps, NotificationItem, NotificationsData } from '@/features/notifications/types/notification.types';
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
import { Link, useRouter } from '@/i18n/navigation';

function NotificationRow({ item, onMarkRead }: { item: NotificationItem; onMarkRead: (id: string) => void }) {
  const tTypes = useTranslations('global.accountNotifications.types');
  const message = formatNotificationMessage(item.type, item.payload, tTypes);
  const isUnread = item.readAt === null;
  const storeName = item.storeId ? String(item.payload.storeName ?? '') : null;

  return (
    <button
      type="button"
      onClick={() => isUnread && onMarkRead(item.id)}
      className={cn(
        'flex items-start gap-2 py-2.5 px-1 rounded-md w-full text-left transition-colors',
        isUnread ? 'bg-primary/5 hover:bg-primary/10' : 'hover:bg-muted/50',
      )}
    >
      {isUnread && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />}
      {!isUnread && <span className="mt-1.5 h-2 w-2 shrink-0" aria-hidden="true" />}
      <div className="flex-1 min-w-0">
        <p className="text-sm text-foreground leading-snug">{message}</p>
        <p className="text-xs text-muted-foreground mt-0.5">
          {storeName && <span className="font-medium">{storeName} · </span>}
          {item.createdAt.toLocaleDateString('es-AR', { day: '2-digit', month: 'short' })}
        </p>
      </div>
    </button>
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
    return <p className="text-sm text-muted-foreground text-center py-4">{t('empty')}</p>;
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
  const [open, setOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const t = useTranslations('global.accountNotifications');
  const ariaLabel = data.unreadCount > 0
    ? t('ariaLabelWithCount', { count: data.unreadCount })
    : t('ariaLabel');
  const triggerVariant = data.unreadCount > 0 ? 'default' : 'ghost';

  return (
    <>
      {/* Desktop: Popover */}
      <div className="hidden md:block">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button variant={triggerVariant} size="icon" aria-label={ariaLabel}>
              <BellWithBadge count={data.unreadCount} />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-80 p-3" align="end">
            <h3 className="text-sm font-semibold mb-2 text-foreground">{t('title')}</h3>
            <NotificationsPanel data={data} onDataChange={setData} onClose={() => setOpen(false)} t={t} />
          </PopoverContent>
        </Popover>
      </div>

      {/* Mobile: bottom Drawer */}
      <div className="block md:hidden">
        <Drawer open={drawerOpen} onOpenChange={setDrawerOpen}>
          <DrawerTrigger asChild>
            <Button variant={triggerVariant} size="icon" aria-label={ariaLabel}>
              <BellWithBadge count={data.unreadCount} />
            </Button>
          </DrawerTrigger>
          <DrawerContent>
            <DrawerHeader className="pb-2">
              <DrawerTitle>{t('title')}</DrawerTitle>
            </DrawerHeader>
            <div className="px-4 pb-6">
              <NotificationsPanel data={data} onDataChange={setData} onClose={() => setDrawerOpen(false)} t={t} />
              <DrawerClose asChild>
                <Button variant="outline" className="w-full mt-4">{t('close')}</Button>
              </DrawerClose>
            </div>
          </DrawerContent>
        </Drawer>
      </div>
    </>
  );
}
