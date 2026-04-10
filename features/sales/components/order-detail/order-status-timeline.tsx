'use client';

import { AnimatePresence } from 'framer-motion';
import { History } from 'lucide-react';
import * as motion from 'motion/react-client';
import { useTranslations } from 'next-intl';
import React from 'react';

import { Badge } from '@/features/global/components/badge/badge';
import {
  BaseCard,
  BaseCardExpandable,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Title } from '@/features/global/components/typography/title/title';
import { useBaseCardContext } from '@/features/global/hooks/use-base-card-context';
import { ExpandToggle } from '@/features/sales/components/order-detail/expand-toggle';
import { TimelineFull } from '@/features/sales/components/order-detail/timeline-full';
import { TimelineMini } from '@/features/sales/components/order-detail/timeline-mini';
import type { OrderStatusTimelineProps } from '@/features/sales/types/order-detail.types';
import type { TimelineItem } from '@/features/sales/types/order-timeline.types';
import { lifecycleBadgeVariant } from '@/features/sales/utils/order-status-display';
import { buildSyntheticPast, getFutureSteps } from '@/features/sales/utils/order-timeline.utils';
import { cn } from '@/features/shadcn/utils/cn';

export function OrderStatusTimeline({
  events,
  lifecycleStatus,
  paymentStatus,
  channel: _channel,
  createdAt,
  completedAt,
  fulfillments,
  expandable: _expandable = true,
  defaultExpanded = false,
}: OrderStatusTimelineProps) {
  const seenTypes = new Set(events.map((e) => e.type));

  const realPast = events.length > 0
    ? events.map((e) => ({
      kind: 'past' as const,
      id: e.id,
      type: e.type,
      labelKey: `detail.timeline.events.${e.type}`,
      createdAt: e.createdAt,
    }))
    : [
      {
        kind: 'past' as const,
        id: '__created__',
        type: 'CREATED' as const,
        labelKey: 'detail.timeline.events.CREATED',
        createdAt,
      },
    ];

  const syntheticPast = buildSyntheticPast(seenTypes, lifecycleStatus, completedAt, fulfillments);
  const futureItems = getFutureSteps(seenTypes, lifecycleStatus, paymentStatus, fulfillments);
  const allPast = [...realPast, ...syntheticPast].sort((a, b) => {
    const timeA = new Date(a.createdAt).getTime();
    const timeB = new Date(b.createdAt).getTime();

    if (timeA !== timeB) return timeA - timeB;

    // Tie-breaker: logically, CREATED should always be first
    if (a.type === 'CREATED') return -1;
    if (b.type === 'CREATED') return 1;

    return 0;
  });

  const allItems: TimelineItem[] = [...allPast, ...futureItems];

  return (
    <BaseCard
      rounded="md"
      size="sm"
      padding="sm"
      grainy
      className='h-full'
      divided
      expandable={_expandable}
      defaultExpanded={defaultExpanded}
    >
      <TimelineHeader
        lifecycleStatus={lifecycleStatus}
        allItems={allItems}
        expandable={_expandable}
      />

      <BaseCardExpandable>
        <TimelineFull
          allItems={allItems}
          lifecycleStatus={lifecycleStatus}
          paymentStatus={paymentStatus}
          fulfillments={fulfillments}
        />
      </BaseCardExpandable>
    </BaseCard>
  );
}

function TimelineHeader({
  lifecycleStatus,
  allItems,
  expandable,
}: {
  lifecycleStatus: OrderStatusTimelineProps['lifecycleStatus'];
  allItems: TimelineItem[];
  expandable: boolean;
}) {
  const t = useTranslations('orders');
  const { expanded } = useBaseCardContext();

  return (
    <BaseCardHeader
      icon={<History className='text-muted-foreground size-5' />}
      title={(
        <Title size="xs" className='text-muted-foreground'>
          {t('detail.timeline.title')}
        </Title>
      )}
      action={
        <TimelineHeaderActions
          allItems={allItems}
          lifecycleStatus={lifecycleStatus}
          expandable={expandable}
        />
      }
      className={cn(expanded && 'border-b border-border/50')}
    />
  );
}

function TimelineHeaderActions({
  allItems,
  lifecycleStatus,
  expandable,
}: {
  allItems: TimelineItem[];
  lifecycleStatus: OrderStatusTimelineProps['lifecycleStatus'];
  expandable: boolean;
}) {
  const t = useTranslations('orders');
  const { expanded } = useBaseCardContext();

  return (
    <div className="flex items-center gap-4 h-9">

      <AnimatePresence mode="popLayout" initial={false}>
        {!expanded && (
          <motion.div
            key="mini-timeline-container"
            className="flex items-center gap-4 h-full"
            initial={{ opacity: 0, x: 10, filter: 'blur(8px)' }}
            animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, x: 10, filter: 'blur(8px)' }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
          >
            <TimelineMini allItems={allItems} />
            <div className="w-px bg-border grow self-stretch" />
          </motion.div>
        )}
      </AnimatePresence>

      <Badge variant={lifecycleBadgeVariant(lifecycleStatus)} size="sm">
        {t(`lifecycleStatus.${lifecycleStatus}` as Parameters<typeof t>[0])}
      </Badge>

      {expandable && <ExpandToggle />}
    </div>
  );
}
