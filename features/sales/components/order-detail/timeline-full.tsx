'use client';

import { useTranslations } from 'next-intl';

import { BaseCardContent } from '@/features/global/components/base-card';
import { Item, itemIconContainerVariants } from '@/features/global/components/item/item';
import { EVENT_CONFIG, FUTURE_CONFIG, LIFECYCLE_CONFIG } from '@/features/sales/constants';
import type { IconVariant, TimelineFullProps } from '@/features/sales/types/order-timeline.types';
import { formatEventDate } from '@/features/sales/utils';
import { cn } from '@/features/shadcn/utils/cn';


export function TimelineFull({
  allItems,
  lifecycleStatus,
  paymentStatus,
  fulfillments,
}: TimelineFullProps) {
  const t = useTranslations('orders');

  return (
    <div className="grid grid-cols-[160px_1fr]">
      {/* Left: compact status summary */}
      <BaseCardContent className="flex items-center justify-center py-4 border-r border-border/50">
        <Item
          layout="vertical"
          size="md"
          variant="ghost"
          padding="none"
          icon={(LIFECYCLE_CONFIG[lifecycleStatus] ?? LIFECYCLE_CONFIG.QUOTE).icon}
          iconVariant={
            (LIFECYCLE_CONFIG[lifecycleStatus] ?? LIFECYCLE_CONFIG.QUOTE)
              .iconVariant
          }
          label={t(`lifecycleStatus.${lifecycleStatus}` as Parameters<typeof t>[0])}
          description={[
            t(`paymentStatus.${paymentStatus}` as Parameters<typeof t>[0]),
            fulfillments[0]
              ? t(
                  `fulfillmentType.${fulfillments[0].type}` as Parameters<
                    typeof t
                  >[0],
                )
              : null,
          ]
            .filter(Boolean)
            .join(' · ')}
          className="w-full"
          showStatusDot
          statusDotColor="info"
        />
      </BaseCardContent>

      {/* Right: horizontal timeline */}
      <BaseCardContent className="flex flex-row items-start py-5 overflow-x-auto">
        {allItems.map((item, i) => {
          const isFirst = i === 0;
          const isLast = i === allItems.length - 1;
          const isFuture = item.kind === 'future';
          const connectorLeftDashed =
            isFuture || (i > 0 && allItems[i - 1].kind === 'future');
          const connectorRightDashed =
            !isLast && (isFuture || allItems[i + 1].kind === 'future');

          const cfg =
            item.kind === 'past'
              ? (EVENT_CONFIG[item.type] ?? EVENT_CONFIG.STATUS_CHANGED)
              : {
                  icon: FUTURE_CONFIG[item.type].icon,
                  iconVariant: 'muted' as IconVariant,
                };

          const label =
            item.kind === 'past'
              ? t(item.labelKey as Parameters<typeof t>[0])
              : t(`detail.timeline.steps.${item.type}` as Parameters<typeof t>[0]);

          const description =
            item.kind === 'past'
              ? formatEventDate(item.createdAt)
              : t('detail.timeline.pending');

          return (
            <div
              key={item.id}
              className={cn(
                'flex-1 flex flex-col items-center min-w-[80px]',
                isFuture && 'opacity-40',
              )}
            >
              {/* Horizontal connector + icon */}
              <div className="flex w-full items-center">
                <div
                  className={cn(
                    'flex-1 h-px',
                    isFirst
                      ? 'invisible'
                      : connectorLeftDashed
                        ? 'border-t border-dashed border-border/40'
                        : 'bg-border/60',
                  )}
                />
                <div
                  className={cn(
                    itemIconContainerVariants({
                      size: 'sm',
                      iconVariant: cfg.iconVariant,
                    }),
                    'shrink-0',
                  )}
                >
                  {cfg.icon}
                </div>
                <div
                  className={cn(
                    'flex-1 h-px',
                    isLast
                      ? 'invisible'
                      : connectorRightDashed
                        ? 'border-t border-dashed border-border/40'
                        : 'bg-border/60',
                  )}
                />
              </div>

              {/* Label + date/pending */}
              <div className="mt-2 px-1 text-center">
                <span className="block text-xs font-medium leading-tight">
                  {label}
                </span>
                <span className="block text-[10px] text-muted-foreground mt-0.5 leading-tight">
                  {description}
                </span>
              </div>
            </div>
          );
        })}
      </BaseCardContent>
    </div>
  );
}
