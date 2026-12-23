import { BaseCard } from '@/features/global/components/base-card';
import type { TimelineCardProps } from '@/features/global/types/timeline.types';

export function TimelineCard({
  expanded,
  onExpandedChange,
  defaultExpanded = false,
  expandable = true,
  divided = true,
  className,
  children,
}: TimelineCardProps) {
  return (
    <BaseCard
      rounded="control"
      size="sm"
      padding="none"
      variant="ghost"
      divided={divided}
      expandable={expandable}
      defaultExpanded={defaultExpanded}
      expanded={expanded}
      onExpandedChange={onExpandedChange}
      className={className}
    >
      {children}
    </BaseCard>
  );
}
