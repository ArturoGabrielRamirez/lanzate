'use client';

import * as motion from 'motion/react-client';
import { useTranslations } from 'next-intl';
import React from 'react';

import { BaseCardContent } from '@/features/global/components/base-card';
import { itemIconContainerVariants } from '@/features/global/components/item/item-variants';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/features/global/components/tooltip/tooltip';
import { EVENT_CONFIG, FUTURE_CONFIG } from '@/features/sales/constants';
import type { IconVariant, TimelineMiniProps } from '@/features/sales/types/order-timeline.types';
import { cn } from '@/features/shadcn/utils/cn';


export function TimelineMini({ allItems }: TimelineMiniProps) {
  const t = useTranslations('orders');

  const lastPastIndex = allItems.reduce(
    (acc, item, idx) => (item.kind === 'past' ? idx : acc),
    -1,
  );
  const firstFutureIndex = allItems.findIndex((item) => item.kind === 'future');

  return (
    <BaseCardContent className="p-0">
      <div className="flex items-center gap-1.5 overflow-hidden py-2 px-1">
        {allItems.map((item, i) => {
          const isLast = i === allItems.length - 1;
          const isFuture = item.kind === 'future';
          const isLatestPast = i === lastPastIndex;
          const isNextStep = isFuture && allItems[i - 1]?.kind === 'past';

          const baseCfg = item.kind === 'past'
            ? (EVENT_CONFIG[item.type] ?? EVENT_CONFIG.STATUS_CHANGED)
            : { icon: FUTURE_CONFIG[item.type].icon, iconVariant: (isNextStep ? 'info' : 'muted') as IconVariant }

          const cfg = {
            ...baseCfg,
            iconVariant: (item.kind === 'past' && item.iconVariantOverride)
              ? item.iconVariantOverride
              : baseCfg.iconVariant,
          }

          const isPastInfo = item.kind === 'past' && cfg.iconVariant === 'info';
          const shouldPulse = isPastInfo || (firstFutureIndex !== -1 ? isNextStep : isLatestPast);

          const label = item.kind === 'past'
            ? t(item.labelKey as Parameters<typeof t>[0])
            : t(`detail.timeline.steps.${item.type}` as Parameters<typeof t>[0]);

          return (
            <React.Fragment key={item.id}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <motion.div
                    className={cn(
                      itemIconContainerVariants({ size: 'sm', iconVariant: cfg.iconVariant }),
                      isFuture && (isNextStep ? 'opacity-70' : 'opacity-30'),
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
                    {React.isValidElement(cfg.icon) &&
                      React.cloneElement(cfg.icon as React.ReactElement<{ className?: string }>, {
                        className: cn('h-3 w-3', (cfg.icon.props as { className?: string }).className),
                      })}
                  </motion.div>
                </TooltipTrigger>
                <TooltipContent side="bottom" sideOffset={12}>
                  {label}
                </TooltipContent>
              </Tooltip>
              {!isLast && (
                <div
                  className={cn(
                    'h-px w-4 shrink-0',
                    isFuture
                      ? 'border-t border-dashed border-border/40'
                      : 'bg-border/60',
                  )}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </BaseCardContent>
  );
}
