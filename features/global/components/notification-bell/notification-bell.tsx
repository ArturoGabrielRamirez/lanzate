'use client';

/**
 * NotificationBell Client Component
 *
 * Global notification bell designed for app-wide placement. V1 wires it to
 * pending follow requests; the generic `items` API allows future notification
 * types (order updates, store events) to be added without component changes.
 *
 * Responsive layout:
 * - Desktop (md+): shadcn/ui Popover — anchored below the bell button
 * - Mobile (<md):  shadcn/ui Drawer  — bottom sheet (consistent with sidebar drawer pattern)
 *
 * Each notification item renders: actor avatar, label linked to their page,
 * and a row of action buttons. Actions call their `onClick` handlers inside
 * `useTransition` so the UI shows a pending state while the server action runs.
 * Uncaught errors are shown as a toast.
 *
 * Props:
 * - `items`  — generic list of NotificationItem (see notification-bell.types.ts)
 * - `count`  — badge count; badge is not rendered when count === 0
 */

import { Bell } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';

import { Avatar } from '@/features/global/components/avatar/avatar';
import { Button } from '@/features/global/components/button/button';
import type {
  NotificationAction,
  NotificationBellProps,
  NotificationItem,
} from '@/features/global/components/notification-bell/notification-bell.types';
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

// ---------------------------------------------------------------------------
// NotificationItemRow
//
// Renders a single notification item: avatar, label link, and action buttons.
// Isolated so each item manages its own transition state independently.
// ---------------------------------------------------------------------------

function NotificationItemRow({ item }: { item: NotificationItem }) {
  const t = useTranslations('global.notifications');
  const [isPending, startTransition] = useTransition();
  const avatarFallback = item.label.replace('@', '').charAt(0).toUpperCase();

  function handleAction(action: NotificationAction) {
    startTransition(async () => {
      try {
        await action.onClick();
      } catch {
        toast.error(t('actionError'));
      }
    });
  }

  return (
    <div className="flex items-center gap-3 py-2">
      {/* Actor avatar */}
      <Avatar
        src={item.avatar ?? undefined}
        alt={item.label}
        fallback={avatarFallback}
        size="sm"
        shape="circle"
      />

      {/* Label linked to relevant entity profile */}
      <Link
        href={item.href}
        className="flex-1 text-sm font-medium text-foreground hover:underline min-w-0 truncate"
      >
        {item.label}
      </Link>

      {/* Action buttons */}
      <div className="flex items-center gap-1.5 shrink-0">
        {item.actions.map((action) => (
          <Button
            key={action.label}
            variant={action.variant ?? 'default'}
            size="xs"
            disabled={isPending}
            onClick={() => handleAction(action)}
          >
            {action.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// NotificationPanel
//
// Shared content rendered inside both the Popover (desktop) and Drawer (mobile).
// ---------------------------------------------------------------------------

function NotificationPanel({ items }: { items: NotificationItem[] }) {
  const t = useTranslations('global.notifications');
  if (items.length === 0) {
    return (
      <p className="text-sm text-muted-foreground text-center py-4">
        {t('empty')}
      </p>
    );
  }

  return (
    <div className="divide-y divide-border">
      {items.map((item) => (
        <NotificationItemRow key={item.id} item={item} />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// BellIcon
//
// Bell icon with badge overlay. Badge is not rendered when count === 0.
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// NotificationBell
// ---------------------------------------------------------------------------

export function NotificationBell({ items, count }: NotificationBellProps) {
  const t = useTranslations('global.notifications');
  const ariaLabel = count > 0
    ? t('ariaLabelWithCount', { count })
    : t('ariaLabel');

  return (
    <>
      {/* Desktop: Popover (hidden on mobile) */}
      <div className="hidden md:block">
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={ariaLabel}>
              <BellIcon count={count} />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-80 p-3" align="end">
            <h3 className="text-sm font-semibold mb-2 text-foreground">{t('title')}</h3>
            <NotificationPanel items={items} />
          </PopoverContent>
        </Popover>
      </div>

      {/* Mobile: bottom Drawer (hidden on desktop) */}
      <div className="block md:hidden">
        <Drawer>
          <DrawerTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={ariaLabel}>
              <BellIcon count={count} />
            </Button>
          </DrawerTrigger>
          <DrawerContent>
            <DrawerHeader className="pb-2">
              <DrawerTitle>{t('title')}</DrawerTitle>
            </DrawerHeader>
            <div className="px-4 pb-6">
              <NotificationPanel items={items} />
              <DrawerClose asChild>
                <Button variant="outline" className="w-full mt-4">
                  {t('close')}
                </Button>
              </DrawerClose>
            </div>
          </DrawerContent>
        </Drawer>
      </div>
    </>
  );
}
