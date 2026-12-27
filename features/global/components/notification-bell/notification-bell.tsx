'use client';

/**
 * NotificationBell Client Component
 *
 * Global notification bell designed for app-wide placement. V1 wires it to
 * pending follow requests; the generic `items` API allows future notification
 * types (order updates, store events) to be added without component changes.
 *
 * Responsive layout comes from the global `BellPopover` (popover on desktop, bottom sheet on phones).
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

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';

import { Avatar } from '@/features/global/components/avatar/avatar';
import { BellPopover } from '@/features/global/components/bell-popover/bell-popover';
import { Button } from '@/features/global/components/button/button';
import type {
  NotificationAction,
  NotificationBellProps,
  NotificationItem,
} from '@/features/global/components/notification-bell/notification-bell.types';
import { Text } from '@/features/global/components/typography/text/text';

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
      <Text size="xs" align="center" className="py-4">
        {t('empty')}
      </Text>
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
// NotificationBell
// ---------------------------------------------------------------------------

export function NotificationBell({ items, count }: NotificationBellProps) {
  const t = useTranslations('global.notifications');
  const ariaLabel = count > 0
    ? t('ariaLabelWithCount', { count })
    : t('ariaLabel');

  return (
    <BellPopover count={count} ariaLabel={ariaLabel} title={t('title')} description={t('description')} closeLabel={t('close')}>
      <NotificationPanel items={items} />
    </BellPopover>
  );
}
