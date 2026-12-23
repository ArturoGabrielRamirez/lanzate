'use client';

import { useTranslations } from 'next-intl';

import { TimelineSteps } from '@/features/global/components/timeline';
import { EVENT_CONFIG, FUTURE_CONFIG, LIFECYCLE_CONFIG } from '@/features/sales/constants';
import type { IconVariant, TimelineFullProps } from '@/features/sales/types/order-timeline.types';
import { formatEventDate } from '@/features/sales/utils';

export function TimelineFull({
  allItems,
  lifecycleStatus,
  paymentStatus,
  fulfillments,
}: TimelineFullProps) {
  const t = useTranslations('orders');

  const lastPastIndex = allItems.reduce(
    (acc, item, idx) => (item.kind === 'past' ? idx : acc),
    -1,
  );
  const firstFutureIndex = allItems.findIndex((item) => item.kind === 'future');
  const lifecycle = LIFECYCLE_CONFIG[lifecycleStatus] ?? LIFECYCLE_CONFIG.QUOTE;

  const steps = allItems.map((item, i) => {
    const isFuture = item.kind === 'future';
    const isNextStep = isFuture && allItems[i - 1]?.kind === 'past';
    const shouldPulse = firstFutureIndex !== -1 ? isNextStep : i === lastPastIndex;

    const baseCfg = item.kind === 'past'
      ? (EVENT_CONFIG[item.type] ?? EVENT_CONFIG.STATUS_CHANGED)
      : { icon: FUTURE_CONFIG[item.type].icon, iconVariant: (isNextStep ? 'info' : 'muted') as IconVariant };
    const iconVariant = item.kind === 'past' && item.iconVariantOverride ? item.iconVariantOverride : baseCfg.iconVariant;

    return {
      id: item.id,
      future: isFuture,
      dimmed: isFuture && !isNextStep,
      pulse: shouldPulse,
      icon: baseCfg.icon,
      iconVariant,
      value: item.kind === 'past'
        ? t(item.labelKey as Parameters<typeof t>[0])
        : t(`detail.timeline.steps.${item.type}` as Parameters<typeof t>[0]),
      // The date is formatted on the client's clock, so server and client may differ
      description: (
        <span suppressHydrationWarning>
          {item.kind === 'past' ? formatEventDate(item.createdAt) : t('detail.timeline.pending')}
        </span>
      ),
    };
  });

  return (
    <TimelineSteps
      summary={{
        icon: lifecycle.icon,
        iconVariant: lifecycle.iconVariant,
        value: t(`lifecycleStatus.${lifecycleStatus}` as Parameters<typeof t>[0]),
        description: [
          t(`paymentStatus.${paymentStatus}` as Parameters<typeof t>[0]),
          fulfillments[0] ? t(`fulfillmentType.${fulfillments[0].type}` as Parameters<typeof t>[0]) : null,
        ]
          .filter(Boolean)
          .join(' · '),
      }}
      steps={steps}
    />
  );
}
