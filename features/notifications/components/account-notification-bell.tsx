'use client';

import { Bell, CheckCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';

import { Button } from '@/features/global/components/button/button';
import { markAccountNotificationsReadAction } from '@/features/notifications/actions/mark-account-notifications-read.action';
import type { AccountNotificationItem, AccountNotificationsData } from '@/features/notifications/types/account-notification.types';
import { Badge } from '@/features/shadcn/components/ui/badge';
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

import type { AccountNotificationType } from '@prisma/client';

function formatNotificationMessage(
  type: AccountNotificationType,
  payload: Record<string, unknown>,
  t: ReturnType<typeof useTranslations<'global.accountNotifications.types'>>,
): string {
  switch (type) {
    case 'EMPLOYEE_INVITE_ACCEPTED':
      return t('EMPLOYEE_INVITE_ACCEPTED', { name: String(payload.accepterName ?? '?'), storeName: String(payload.storeName ?? '?') });
    case 'EMPLOYEE_INVITE_REJECTED':
      return t('EMPLOYEE_INVITE_REJECTED', { name: String(payload.accepterName ?? '?'), storeName: String(payload.storeName ?? '?') });
    case 'ADDED_TO_STORE':
      return t('ADDED_TO_STORE', { storeName: String(payload.storeName ?? '?') });
    case 'PLAN_CHANGED':
      return t('PLAN_CHANGED', { planName: String(payload.newPlan ?? '?') });
    case 'PLAN_ACTIVATED':
      return t('PLAN_ACTIVATED', { planName: String(payload.planName ?? '?') });
    case 'PLAN_CANCELLED':
      return t('PLAN_CANCELLED');
    default:
      return type;
  }
}

function BellIcon({ count }: { count: number }) {
  return (
    <div className="relative inline-flex">
      <Bell className="h-5 w-5" aria-hidden="true" />
      {count > 0 && (
        <Badge
          className={cn(
            'absolute -top-2 -right-2 h-4 min-w-4 px-1 text-[10px] leading-none',
            'flex items-center justify-center pointer-events-none',
          )}
          variant="default"
        >
          {count > 99 ? '99+' : count}
        </Badge>
      )}
    </div>
  );
}

function NotificationRow({ item }: { item: AccountNotificationItem }) {
  const tTypes = useTranslations('global.accountNotifications.types');
  const message = formatNotificationMessage(item.type, item.payload, tTypes);
  const isUnread = item.readAt === null;

  return (
    <div className={cn('flex items-start gap-2 py-2.5 px-1 rounded-md', isUnread && 'bg-primary/5')}>
      {isUnread && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />}
      {!isUnread && <span className="mt-1.5 h-2 w-2 shrink-0" aria-hidden="true" />}
      <div className="flex-1 min-w-0">
        <p className="text-sm text-foreground leading-snug">{message}</p>
        <p className="text-xs text-muted-foreground mt-0.5">
          {item.createdAt.toLocaleDateString('es-AR', { day: '2-digit', month: 'short' })}
        </p>
      </div>
    </div>
  );
}

function NotificationsPanel({
  data,
  onMarkRead,
  t,
}: {
  data: AccountNotificationsData;
  onMarkRead: () => void;
  t: ReturnType<typeof useTranslations<'global.accountNotifications'>>;
}) {
  const [isPending, startTransition] = useTransition();

  const handleMarkRead = () => {
    startTransition(async () => {
      await markAccountNotificationsReadAction();
      onMarkRead();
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
            onClick={handleMarkRead}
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
          <NotificationRow key={item.id} item={item} />
        ))}
      </div>
    </div>
  );
}

interface AccountNotificationBellProps {
  data: AccountNotificationsData;
}

export function AccountNotificationBell({ data }: AccountNotificationBellProps) {
  const t = useTranslations('global.accountNotifications');
  const ariaLabel = data.unreadCount > 0
    ? t('ariaLabelWithCount', { count: data.unreadCount })
    : t('ariaLabel');
  const triggerVariant = data.unreadCount > 0 ? 'default' : 'ghost';

  const panel = <NotificationsPanel data={data} onMarkRead={() => {}} t={t} />;

  return (
    <>
      {/* Desktop: Popover */}
      <div className="hidden md:block">
        <Popover>
          <PopoverTrigger asChild>
            <Button variant={triggerVariant} size="icon" aria-label={ariaLabel}>
              <BellIcon count={data.unreadCount} />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-80 p-3" align="end">
            <h3 className="text-sm font-semibold mb-2 text-foreground">{t('title')}</h3>
            {panel}
          </PopoverContent>
        </Popover>
      </div>

      {/* Mobile: bottom Drawer */}
      <div className="block md:hidden">
        <Drawer>
          <DrawerTrigger asChild>
            <Button variant={triggerVariant} size="icon" aria-label={ariaLabel}>
              <BellIcon count={data.unreadCount} />
            </Button>
          </DrawerTrigger>
          <DrawerContent>
            <DrawerHeader className="pb-2">
              <DrawerTitle>{t('title')}</DrawerTitle>
            </DrawerHeader>
            <div className="px-4 pb-6">
              {panel}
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
