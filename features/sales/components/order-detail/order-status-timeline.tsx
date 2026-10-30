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
import { RESERVATION_EXPIRED_REASON } from '@/features/sales/constants/reservation-expiry.constants';
import type { OrderStatusTimelineProps } from '@/features/sales/types/order-detail.types';
import type { IconVariant, OrderEventType, TimelineItem } from '@/features/sales/types/order-timeline.types';
import { getMpPaymentIssues } from '@/features/sales/utils/mp-payment-issues';
import { getOfflineSaleInfo } from '@/features/sales/utils/offline-sale-info';
import { lifecycleBadgeVariant } from '@/features/sales/utils/order-status-display';
import { buildSyntheticPast, deduplicateTimelineEvents, getFutureSteps, resolveFulfillmentUpdatedIconVariant, resolvePaymentUpdatedIconVariant } from '@/features/sales/utils/order-timeline.utils';
import { getStockWarnings } from '@/features/sales/utils/stock-warnings';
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
  const dedupedEvents = deduplicateTimelineEvents(events);
  const seenTypes = new Set(dedupedEvents.map((e) => e.type));

  const realPast = dedupedEvents.length > 0
    ? dedupedEvents.filter((e) => e.type !== 'PAYMENT_METHOD_CHANGED').map((e) => {
      const toData = e.to as { paymentStatus?: string; fulfillmentStatus?: string; subStatus?: string | null } | null

      let iconVariantOverride: IconVariant | undefined
      let labelKey = `detail.timeline.events.${e.type}`

      // If the order is completed, all past events should be success/green
      const isOrderCompleted = lifecycleStatus === 'COMPLETED'

      // Sale charged without connection and uploaded later by the POS queue
      if (e.type === 'CREATED' && getOfflineSaleInfo([e])) {
        labelKey = 'detail.timeline.events.CREATED_OFFLINE'
      }

      // Stock notes of the sale: expired units sold, lots short (point 11)
      if (e.type === 'NOTE_ADDED' && getStockWarnings([e]).length > 0) {
        labelKey = 'detail.timeline.events.NOTE_STOCK'
      }

      // MercadoPago payment the owner has to look at: paid twice, other amount or currency (block 1)
      if (e.type === 'NOTE_ADDED' && getMpPaymentIssues([e]).length > 0) {
        labelKey = 'detail.timeline.events.NOTE_PAYMENT_ISSUE'
      }

      // Reservation deadline moved, or the order expired without payment (block 3)
      const metadata = e.metadata && typeof e.metadata === 'object' ? (e.metadata as Record<string, unknown>) : null
      if (e.type === 'NOTE_ADDED' && metadata?.reservationExtended) {
        labelKey = 'detail.timeline.events.NOTE_RESERVATION_EXTENDED'
      }
      if (e.type === 'CANCELLED' && metadata?.reasonCode === RESERVATION_EXPIRED_REASON) {
        labelKey = 'detail.timeline.events.CANCELLED_EXPIRED'
      }

      if (e.type === 'PAYMENT_UPDATED') {
        iconVariantOverride = isOrderCompleted
          ? 'success'
          : resolvePaymentUpdatedIconVariant(paymentStatus, toData?.paymentStatus)

        if (toData?.paymentStatus === 'PARTIALLY_PAID') {
          labelKey = 'detail.timeline.events.PAYMENT_PARTIAL'
        }
      }

      if (e.type === 'FULFILLMENT_UPDATED') {
        iconVariantOverride = isOrderCompleted
          ? 'success'
          : resolveFulfillmentUpdatedIconVariant(toData?.fulfillmentStatus)

        if (toData?.subStatus) {
          labelKey = `detail.timeline.events.FULFILLMENT_${toData.subStatus}`
        }
      }

      return {
        kind: 'past' as const,
        id: e.id,
        type: e.type as OrderEventType,
        labelKey,
        createdAt: e.createdAt,
        iconVariantOverride,
      }
    })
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
