import { DetailListItem } from '@/features/global/components/detail-list/detail-list-item';
import type { DetailListProps } from '@/features/global/types/detail-list.types';
import { cn } from '@/features/shadcn/utils/cn';

/** List of records inside a detail card (payments, movements, adjustments): one divider under each row. */
function DetailList({ children, className }: DetailListProps) {
  return <ul className={cn('flex flex-col divide-y divide-border/40', className)}>{children}</ul>;
}

export { DetailList, DetailListItem };
