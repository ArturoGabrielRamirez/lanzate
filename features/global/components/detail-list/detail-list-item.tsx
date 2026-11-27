import { Text } from '@/features/global/components/typography/text/text';
import type { DetailListItemProps } from '@/features/global/types/detail-list.types';
import { cn } from '@/features/shadcn/utils/cn';

/** One record of a DetailList: solid title, muted description, badge, figure and an action at the end. */
export function DetailListItem({ title, description, badge, value, struck = false, action }: DetailListItemProps) {
  return (
    <li className="flex items-center gap-3 py-2">
      <div className="flex min-w-0 flex-1 flex-col">
        <Text as="span" size="sm" tone="inherit" weight="medium">
          {title}
        </Text>
        {description && <Text as="span" size="caption">{description}</Text>}
      </div>
      {badge}
      {value !== undefined && (
        <Text
          as="span"
          size="sm"
          tone={struck ? 'muted' : 'inherit'}
          weight="semibold"
          tabular
          className={cn(struck && 'line-through')}
        >
          {value}
        </Text>
      )}
      {action}
    </li>
  );
}
