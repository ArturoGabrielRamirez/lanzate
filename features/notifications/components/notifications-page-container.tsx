'use client';

import { Bell, CheckCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { parseAsInteger, parseAsStringEnum, useQueryStates } from 'nuqs';
import { useState, useTransition } from 'react';

import { Button } from '@/features/global/components/button/button';
import { Item } from '@/features/global/components/item/item';
import { ListPagination } from '@/features/global/components/pagination/list-pagination';
import { markNotificationReadAction } from '@/features/notifications/actions/mark-notification-read.action';
import { markNotificationsReadAction } from '@/features/notifications/actions/mark-notifications-read.action';
import type { NotificationCategory, NotificationItem } from '@/features/notifications/types/notification.types';
import { formatNotificationMessage } from '@/features/notifications/utils/format-notification-message';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/features/shadcn/components/ui/select';
import { cn } from '@/features/shadcn/utils/cn';

export interface NotificationsPageContainerProps {
  initialEntries: NotificationItem[];
  initialTotal: number;
  page: number;
  pageSize: number;
}

export function NotificationsPageContainer({
  initialEntries,
  initialTotal,
  page,
  pageSize,
}: NotificationsPageContainerProps) {
  const t = useTranslations('global.accountNotifications');
  const tTypes = useTranslations('global.accountNotifications.types');
  const [isPending, startTransition] = useTransition();
  const [entries, setEntries] = useState(initialEntries);

  const [searchParams, setSearchParams] = useQueryStates(
    {
      page: parseAsInteger.withDefault(1),
      pageSize: parseAsInteger.withDefault(20),
      category: parseAsStringEnum<NotificationCategory>(['all', 'account', 'operational']).withDefault('all'),
    },
    { shallow: false },
  );

  const handlePageChange = (newPage: number) => {
    const totalPages = Math.ceil(initialTotal / pageSize);
    if (newPage < 1 || newPage > totalPages) return;
    startTransition(() => { void setSearchParams({ page: newPage }); });
  };

  const handlePageSizeChange = (newSize: string) => {
    startTransition(() => { void setSearchParams({ pageSize: parseInt(newSize, 10), page: 1 }); });
  };

  const handleCategoryChange = (newCategory: string) => {
    startTransition(() => { void setSearchParams({ category: newCategory as NotificationCategory, page: 1 }); });
  };

  const handleMarkRead = (id: string) => {
    const target = entries.find((item) => item.id === id);
    if (!target || target.readAt !== null) return;

    setEntries((prev) => prev.map((item) => (item.id === id ? { ...item, readAt: new Date() } : item)));
    markNotificationReadAction(id).catch((e) => console.error('[notifications page] mark read error:', e));
  };

  const handleMarkAllRead = () => {
    setEntries((prev) => prev.map((item) => ({ ...item, readAt: item.readAt ?? new Date() })));
    startTransition(async () => {
      await markNotificationsReadAction();
    });
  };

  const hasUnread = entries.some((item) => item.readAt === null);

  return (
    <div className="flex w-full flex-col gap-4 grow">
      <div className="flex items-center justify-between gap-2">
        <Select value={searchParams.category} onValueChange={handleCategoryChange}>
          <SelectTrigger className="h-8 w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('categoryAll')}</SelectItem>
            <SelectItem value="account">{t('categoryAccount')}</SelectItem>
            <SelectItem value="operational">{t('categoryOperational')}</SelectItem>
          </SelectContent>
        </Select>

        {hasUnread && (
          <Button variant="ghost" size="xs" onClick={handleMarkAllRead} className="text-xs text-muted-foreground gap-1">
            <CheckCheck className="h-3 w-3" />
            {t('markAllRead')}
          </Button>
        )}
      </div>

      <div className={cn('flex flex-1 flex-col divide-y divide-border transition-opacity', isPending && 'opacity-60 pointer-events-none')}>
        {entries.length === 0 ? (
          <Item
            className="flex flex-col gap-2 border-dashed opacity-50 grow justify-center"
            variant="default"
            layout="vertical"
            icon={<Bell className="h-4 w-4" />}
            label={t('empty')}
            size="lg"
          />
        ) : (
          entries.map((item) => {
            const message = formatNotificationMessage(item.type, item.payload, tTypes);
            const isUnread = item.readAt === null;
            const storeName = item.storeId ? String(item.payload.storeName ?? '') : null;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => isUnread && handleMarkRead(item.id)}
                className={cn(
                  'flex items-start gap-3 py-3 px-1 w-full text-left transition-colors',
                  isUnread ? 'bg-primary/5 hover:bg-primary/10' : 'hover:bg-muted/50',
                )}
              >
                {isUnread && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />}
                {!isUnread && <span className="mt-1.5 h-2 w-2 shrink-0" aria-hidden="true" />}
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-foreground leading-snug">{message}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {storeName && <span className="font-medium">{storeName} · </span>}
                    {item.createdAt.toLocaleDateString('es-AR', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </p>
                </div>
              </button>
            );
          })
        )}
      </div>

      <ListPagination
        currentPage={page}
        pageSize={pageSize}
        totalItems={initialTotal}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
        isPending={isPending}
      />
    </div>
  );
}
