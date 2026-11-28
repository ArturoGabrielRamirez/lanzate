'use client';

import { AnimatePresence } from 'framer-motion';
import { History } from 'lucide-react';
import * as motion from 'motion/react-client';
import { useTranslations } from 'next-intl';
import React from 'react';

import { Badge } from '@/features/global/components/badge/badge';
import {
  BaseCardExpandable,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { TimelineCard, TimelineExpandToggle } from '@/features/global/components/timeline';
import { Title } from '@/features/global/components/typography/title/title';
import { useBaseCardContext } from '@/features/global/hooks/use-base-card-context';
import { TimelineFull } from '@/features/sales/components/order-detail/timeline-full';
import { TimelineMini } from '@/features/sales/components/order-detail/timeline-mini';
import type { OrderStatusTimelineProps } from '@/features/sales/types/order-detail.types';
import type { TimelineItem } from '@/features/sales/types/order-timeline.types';
import { buildOrderTimelineItems } from '@/features/sales/utils/build-order-timeline-items';
import { lifecycleBadgeVariant } from '@/features/sales/utils/order-status-display';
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
  const allItems: TimelineItem[] = buildOrderTimelineItems({
    events,
    lifecycleStatus,
    paymentStatus,
    createdAt,
    completedAt,
    fulfillments,
  });

  return (
    <TimelineCard
      expandable={_expandable}
      defaultExpanded={defaultExpanded}
      className='h-full'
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
    </TimelineCard>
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
        <div className="flex items-center gap-3">
          <Title size="xs" className='text-muted-foreground'>
            {t('detail.timeline.title')}
          </Title>
          <Badge variant={lifecycleBadgeVariant(lifecycleStatus)} size="sm">
            {t(`lifecycleStatus.${lifecycleStatus}` as Parameters<typeof t>[0])}
          </Badge>
        </div>
      )}
      action={
        <TimelineHeaderActions
          allItems={allItems}
          expandable={expandable}
        />
      }
      className={cn(expanded && 'border-b border-border/50')}
    />
  );
}

function TimelineHeaderActions({
  allItems,
  expandable,
}: {
  allItems: TimelineItem[];
  expandable: boolean;
}) {
  const t = useTranslations('orders');
  const { expanded } = useBaseCardContext();

  return (
    <div className="flex items-center gap-4 h-9 overflow-hidden">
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

      {expandable && (
        <TimelineExpandToggle
          ariaLabel={t('detail.timeline.expand')}
          ariaLabelExpanded={t('detail.timeline.collapse')}
        />
      )}
    </div>
  );
}
