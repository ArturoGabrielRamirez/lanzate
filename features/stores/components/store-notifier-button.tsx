'use client';

import { Bell, CalendarX2, CircleDollarSign, PackageOpen, ShoppingBag } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/features/global/components/button/button';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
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
import type { StoreNotificationsData } from '@/features/stores/types';
import type { StoreNotifierButtonProps } from '@/features/stores/types/components';
import { Link } from '@/i18n/navigation';

function BellBadge({ count }: { count: number }) {
  return (
    <div className="relative inline-flex">
      <Bell className="h-5 w-5" aria-hidden="true" />
      {count > 0 && (
        <Badge
          className="absolute -top-2 -right-2 h-4 min-w-4 px-1 text-[10px] leading-none flex items-center justify-center pointer-events-none"
          variant="default"
        >
          {count > 99 ? '99+' : count}
        </Badge>
      )}
    </div>
  );
}

function NotificationsPanel({
  notificationsData,
  subdomain,
}: {
  notificationsData: StoreNotificationsData;
  subdomain: string;
}) {
  const t = useTranslations('store.notifications');
  const { nearExpiryCount, expiredCount, pendingCreditCount, openOrderCount, totalCount } = notificationsData;
  const expiryHref = `/stores/${subdomain}/operations/expiry` as const;
  const ordersHref = `/stores/${subdomain}/orders` as const;

  if (totalCount === 0) {
    return (
      <p className="text-sm text-muted-foreground text-center py-4">{t('empty')}</p>
    );
  }

  return (
    <div className="flex flex-col divide-y divide-border">
      {expiredCount > 0 && (
        <Link
          href={expiryHref}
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
  );
}

export function StoreNotifierButton({ notificationsData, subdomain }: StoreNotifierButtonProps) {
  const t = useTranslations('store.notifications');
  const isMobile = useIsMobile();
  const { totalCount } = notificationsData;
  const ariaLabel = totalCount > 0
    ? t('ariaLabelWithCount', { count: totalCount })
    : t('ariaLabel');
  const triggerVariant = totalCount > 0 ? 'default' : 'ghost';

  const panel = <NotificationsPanel notificationsData={notificationsData} subdomain={subdomain} />;

  if (isMobile) {
    return (
      <Drawer>
        <DrawerTrigger asChild>
          <Button variant={triggerVariant} size="icon" aria-label={ariaLabel}>
            <BellBadge count={totalCount} />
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
    );
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant={triggerVariant} size="icon" aria-label={ariaLabel}>
          <BellBadge count={totalCount} />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-3" align="end">
        <h3 className="text-sm font-semibold mb-2 text-foreground">{t('title')}</h3>
        {panel}
      </PopoverContent>
    </Popover>
  );
}
