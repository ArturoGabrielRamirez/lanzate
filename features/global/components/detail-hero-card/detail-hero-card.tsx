import { IndustrialCard } from '@/features/global/components/industrial-card';
import type { DetailHeroCardProps } from '@/features/global/types/detail-hero-card.types';

/** Side card of the detail pages: the industrial frame, raised from the page, with a title and optional action and footer. */
export function DetailHeroCard({ title, action, footer, padded = true, className, children }: DetailHeroCardProps) {
  return (
    <IndustrialCard
      tone="raised"
      grainy
      tag={title}
      action={action}
      footer={footer ? <div className="flex flex-wrap justify-end gap-2 p-3">{footer}</div> : undefined}
      className={className}
      contentClassName={padded ? 'p-3' : undefined}
    >
      {children}
    </IndustrialCard>
  );
}
