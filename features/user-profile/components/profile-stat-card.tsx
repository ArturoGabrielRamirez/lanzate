'use client';

import { IndustrialCard } from '@/features/global/components/industrial-card';
import type { ProfileStatCardProps } from '@/features/user-profile/types';

/**
 * One stat of the public profile (followers, likes...). With `onClick` the whole
 * card is a single button that opens a drawer; without it, it is read-only.
 */
export function ProfileStatCard({ icon, label, value, onClick, ariaLabel }: ProfileStatCardProps) {
  const interactiveProps = onClick
    ? {
        role: 'button' as const,
        tabIndex: 0,
        'aria-label': ariaLabel,
        onClick,
        onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onClick();
          }
        },
      }
    : {};

  return (
    <IndustrialCard
      tag={label}
      grainy
      tone="raised"
      hover={Boolean(onClick)}
      interactive={Boolean(onClick)}
      contentClassName="flex-row items-center gap-3 px-3 py-2.5"
      className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      {...interactiveProps}
    >
      <span className="text-muted-foreground">{icon}</span>
      <span className="text-2xl font-semibold tabular-nums">{value}</span>
    </IndustrialCard>
  );
}
