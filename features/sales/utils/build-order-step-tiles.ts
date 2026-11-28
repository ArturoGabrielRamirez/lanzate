import type { StatTileProps } from '@/features/global/types/stat-tile.types';
import { EVENT_CONFIG, FUTURE_CONFIG } from '@/features/sales/constants';
import type { IconVariant, TimelineItem } from '@/features/sales/types/order-timeline.types';
import { formatEventDate } from '@/features/sales/utils/order-timeline.utils';


/**
 * The progress of an order as tiles (created, payment, fulfillment, complete...): what already
 * happened shows its date, the next step is highlighted and pulses, the later ones are faded.
 * `t` translates the keys of the `orders` namespace.
 */
export function buildOrderStepTiles(allItems: TimelineItem[], t: (key: string) => string): StatTileProps[] {
  const lastPastIndex = allItems.reduce((acc, item, index) => (item.kind === 'past' ? index : acc), -1);
  const firstFutureIndex = allItems.findIndex((item) => item.kind === 'future');

  return allItems.map((item, index) => {
    const isFuture = item.kind === 'future';
    const isNextStep = isFuture && allItems[index - 1]?.kind === 'past';
    const pulse = firstFutureIndex !== -1 ? isNextStep : index === lastPastIndex;

    const base = item.kind === 'past'
      ? (EVENT_CONFIG[item.type] ?? EVENT_CONFIG.STATUS_CHANGED)
      : { icon: FUTURE_CONFIG[item.type].icon, iconVariant: (isNextStep ? 'info' : 'muted') as IconVariant };
    const iconVariant = item.kind === 'past' && item.iconVariantOverride ? item.iconVariantOverride : base.iconVariant;

    return {
      icon: base.icon,
      iconVariant,
      value: item.kind === 'past' ? t(item.labelKey) : t(`detail.timeline.steps.${item.type}`),
      description: item.kind === 'past' ? formatEventDate(item.createdAt) : t('detail.timeline.pending'),
      align: 'center' as const,
      mono: false,
      dimmed: isFuture && !isNextStep,
      pulse,
    };
  });
}
