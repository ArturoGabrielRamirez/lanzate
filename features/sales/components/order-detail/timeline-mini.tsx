'use client';

import { useTranslations } from 'next-intl';
import React from 'react';

import { BaseCardContent } from '@/features/global/components/base-card';
import { itemIconContainerVariants } from '@/features/global/components/item/item-variants';
import { EVENT_CONFIG, FUTURE_CONFIG } from '@/features/sales/constants';
import type { IconVariant, TimelineMiniProps } from '@/features/sales/types/order-timeline.types';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/features/shadcn/components/ui/tooltip';
import { cn } from '@/features/shadcn/utils/cn';


export function TimelineMini({ allItems }: TimelineMiniProps) {
  const t = useTranslations('orders');

  return (
    <BaseCardContent className="p-0">
      <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
        {allItems.map((item, i) => {
          const isLast = i === allItems.length - 1;
          const isFuture = item.kind === 'future';

          const cfg =
            item.kind === 'past'
              ? (EVENT_CONFIG[item.type] ?? EVENT_CONFIG.STATUS_CHANGED)
              : {
                icon: FUTURE_CONFIG[item.type].icon,
                iconVariant: 'muted' as IconVariant,
              };

          const label = item.kind === 'past'
            ? t(item.labelKey as Parameters<typeof t>[0])
            : t(`detail.timeline.steps.${item.type}` as Parameters<typeof t>[0]);

          return (
            <React.Fragment key={item.id}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div
                    className={cn(
                      itemIconContainerVariants({ size: 'sm', iconVariant: cfg.iconVariant }),
                      item.kind === 'future' && 'opacity-40',
                      'shrink-0',
                    )}
                  >
                    {React.isValidElement(cfg.icon) &&
                      React.cloneElement(cfg.icon as React.ReactElement<{ className?: string }>, {
                        className: cn('h-3 w-3', (cfg.icon.props as { className?: string }).className),
                      })}
                  </div>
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
