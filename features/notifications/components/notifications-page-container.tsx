'use client';

import { AnimatePresence, motion, type Variants } from 'framer-motion';
import { Bell, CheckCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { parseAsInteger, parseAsStringEnum, useQueryStates } from 'nuqs';
import { useState, useTransition } from 'react';

import { Button } from '@/features/global/components/button/button';
import { IndustrialTableShell } from '@/features/global/components/industrial-table';
import { Item } from '@/features/global/components/item/item';
import { ListPagination } from '@/features/global/components/pagination/list-pagination';
import { markNotificationReadAction } from '@/features/notifications/actions/mark-notification-read.action';
import { markNotificationsReadAction } from '@/features/notifications/actions/mark-notifications-read.action';
import { NotificationItemRow } from '@/features/notifications/components/notification-item-row';
import type { NotificationCategory, NotificationItem as NotificationItemData } from '@/features/notifications/types/notification.types';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/features/shadcn/components/ui/select';
import { cn } from '@/features/shadcn/utils/cn';

export interface NotificationsPageContainerProps {
  initialEntries: NotificationItemData[];
  initialTotal: number;
  page: number;
  pageSize: number;
}

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.3, ease: [0.4, 0, 0.2, 1] },
  },
  exit: {
    opacity: 0,
    y: -10,
    transition: { duration: 0.2, ease: 'easeIn' },
  },
};

export function NotificationsPageContainer({
  initialEntries,
  initialTotal,
  page,
  pageSize,
}: NotificationsPageContainerProps) {
  const t = useTranslations('global.accountNotifications');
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
        <span className="font-mono text-xs tracking-wide text-primary/80">
          {t('title')}{initialTotal > 0 && ` (${initialTotal})`}
        </span>

        <div className="flex items-center gap-2">
          {hasUnread && (
            <Button variant="ghost" size="xs" onClick={handleMarkAllRead} className="gap-1 rounded-[4px] text-xs text-muted-foreground">
              <CheckCheck className="h-3 w-3" />
              {t('markAllRead')}
            </Button>
          )}

          <Select value={searchParams.category} onValueChange={handleCategoryChange}>
            <SelectTrigger className="h-8 w-36 rounded-[4px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('categoryAll')}</SelectItem>
              <SelectItem value="account">{t('categoryAccount')}</SelectItem>
              <SelectItem value="operational">{t('categoryOperational')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className={cn('flex flex-1 flex-col gap-1.5 transition-opacity duration-200', isPending && 'opacity-60 pointer-events-none')}>
        {entries.length === 0 ? (
          <Item
            className="grow flex-col justify-center gap-2 border-dashed opacity-50"
            variant="default"
            layout="vertical"
            icon={<Bell className="h-4 w-4" />}
            label={t('empty')}
            size="lg"
          />
        ) : (
          <IndustrialTableShell>
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              className="flex flex-col divide-y divide-border"
            >
              <AnimatePresence mode="popLayout" initial={false}>
                {entries.map((item) => (
                  <motion.div
                    key={item.id}
                    variants={itemVariants}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    layout
                  >
                    <NotificationItemRow item={item} onMarkRead={handleMarkRead} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
          </IndustrialTableShell>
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
