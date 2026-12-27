import { DetailHeroCard } from '@/features/global/components/detail-hero-card';
import type { DetailActionsCardProps } from '@/features/global/types/detail-actions-card.types';

/**
 * The "Actions" card of a detail page: the industrial side card with the buttons stacked. The
 * buttons (and the triggers that wrap them) fill the width and align their content to the start, so
 * the pages do not repeat that on each button.
 */
export function DetailActionsCard({ title, children, dialogs, className }: DetailActionsCardProps) {
  return (
    <>
      <DetailHeroCard title={title} className={className}>
        <div className="flex flex-col gap-2 *:w-full [&_[data-slot=button]]:justify-start">{children}</div>
      </DetailHeroCard>
      {dialogs}
    </>
  );
}
