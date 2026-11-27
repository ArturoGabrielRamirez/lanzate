'use client';

import * as motion from 'motion/react-client';
import { useTranslations } from 'next-intl';

import { BaseCardContent } from '@/features/global/components/base-card';
import { Item, itemIconContainerVariants } from '@/features/global/components/item/item';
import { Text } from '@/features/global/components/typography/text/text';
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

  const lastPastIndex = allItems.reduce(
    (acc, item, idx) => (item.kind === 'past' ? idx : acc),
    -1,
  );
  const firstFutureIndex = allItems.findIndex((item) => item.kind === 'future');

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
      <BaseCardContent className="flex flex-row items-start py-5 overflow-x-auto overflow-y-hidden scrollbar-none">
        {allItems.map((item, i) => {
          const isFirst = i === 0;
          const isLast = i === allItems.length - 1;
          const isFuture = item.kind === 'future';
          const isLatestPast = i === lastPastIndex;
          const isNextStep = isFuture && allItems[i - 1]?.kind === 'past';
          const shouldPulse = firstFutureIndex !== -1 ? isNextStep : isLatestPast;

          const connectorLeftDashed =
            isFuture || (i > 0 && allItems[i - 1].kind === 'future');
          const connectorRightDashed =
            !isLast && (isFuture || allItems[i + 1].kind === 'future');

          const baseCfg = item.kind === 'past'
            ? (EVENT_CONFIG[item.type] ?? EVENT_CONFIG.STATUS_CHANGED)
            : { icon: FUTURE_CONFIG[item.type].icon, iconVariant: (isNextStep ? 'info' : 'muted') as IconVariant }

          const cfg = {
            ...baseCfg,
            iconVariant: (item.kind === 'past' && item.iconVariantOverride)
              ? item.iconVariantOverride
              : baseCfg.iconVariant,
          }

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
                isFuture && (isNextStep ? 'opacity-70' : 'opacity-30'),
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
                <motion.div
                  className={cn(
                    itemIconContainerVariants({
                      size: 'sm',
                      iconVariant: cfg.iconVariant,
                    }),
                    'shrink-0',
                    shouldPulse && 'relative z-10',
                  )}
                  animate={
                    shouldPulse
                      ? {
                          scale: [1, 1.15, 1],
                        }
                      : {}
                  }
                  transition={
                    shouldPulse
                      ? {
                          duration: 2,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        }
                      : {}
                  }
                >
                  {shouldPulse && (
                    <motion.div
                      className={cn(
                        'absolute inset-0 rounded-md -z-10',
                        cfg.iconVariant === 'warning'     ? 'bg-yellow-500/20' :
                        cfg.iconVariant === 'destructive' ? 'bg-red-500/20'    :
                        cfg.iconVariant === 'info'        ? 'bg-blue-500/20'   :
                        cfg.iconVariant === 'primary'     ? 'bg-primary/20'    :
                        'bg-green-500/20',
                      )}
                      animate={{
                        scale: [1, 1.5, 1],
                        opacity: [0.3, 0, 0.3],
                      }}
                      transition={{
                        duration: 2,
                        repeat: Infinity,
                        ease: 'easeOut',
                      }}
                    />
                  )}
                  {cfg.icon}
                </motion.div>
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
                <Text as="span" size="2xs" className="block mt-0.5 leading-tight" suppressHydrationWarning>
                  {description}
                </Text>
              </div>
            </div>
          );
        })}
      </BaseCardContent>
    </div>
  );
}
