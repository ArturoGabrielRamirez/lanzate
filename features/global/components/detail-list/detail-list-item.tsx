import { itemIconContainerVariants } from '@/features/global/components/item/item-variants';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/features/global/components/tooltip/tooltip';
import { Text } from '@/features/global/components/typography/text/text';
import type { DetailListItemProps } from '@/features/global/types/detail-list.types';
import { cn } from '@/features/shadcn/utils/cn';

/**
 * One record of a DetailList: solid title, muted description, badge, figure and an action at the
 * end; `children` go full width under the row.
 */
export function DetailListItem({
  icon,
  title,
  description,
  badge,
  value,
  valueNote,
  struck = false,
  struckVariant = 'muted',
  valueTooltip,
  action,
  children,
  as: Element = 'li',
  rootProps,
}: DetailListItemProps) {
  return (
    <Element className="flex flex-col gap-2 border-b border-border/40 py-2" {...rootProps}>
      <div className="flex items-start gap-3">
        {icon && (
          <span className={itemIconContainerVariants({ size: 'sm', rounded: 'control', iconVariant: 'primary' })}>{icon}</span>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <Text as="span" size="sm" tone="inherit" weight="medium">
            {title}
          </Text>
          {typeof description === 'string' ? (
            <Text as="span" size="caption">{description}</Text>
          ) : (
            description
          )}
        </div>
        {badge}
        {(value !== undefined || valueNote) && (
          <div className="flex shrink-0 flex-col items-end">
            {value !== undefined && (() => {
              const figure = (
                <Text
                  as="span"
                  size="sm"
                  tone={struck ? struckVariant : 'inherit'}
                  weight="semibold"
                  tabular
                  className={cn(struck && 'line-through')}
                >
                  {value}
                </Text>
              );
              return valueTooltip ? (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>{figure}</TooltipTrigger>
                    <TooltipContent>
                      <Text size="inherit" tone="inherit">{valueTooltip}</Text>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              ) : (
                figure
              );
            })()}
            {valueNote}
          </div>
        )}
        {action}
      </div>
      {children}
    </Element>
  );
}
