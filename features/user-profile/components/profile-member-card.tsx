'use client';

import { IndustrialCard } from '@/features/global/components/industrial-card';
import { Text } from '@/features/global/components/typography/text/text';
import type { ProfileMemberCardProps } from '@/features/user-profile/types';

/**
 * First card of the profile's strip: "Member since" with the date on the right of the plate
 * and the person's bio, in quotes, as its content (a dash while there is none).
 */
export function ProfileMemberCard({ label, since, bio }: ProfileMemberCardProps) {
  return (
    <IndustrialCard
      tag={label}
      grainy
      tone="raised"
      rev={<span className="tabular-nums">{since}</span>}
      contentClassName="justify-center px-3 py-2.5"
    >
      {bio ? (
        <Text size="sm" tone="inherit" weight="normal" clamp={3}>
          &ldquo;{bio}&rdquo;
        </Text>
      ) : (
        <Text size="sm">&mdash;</Text>
      )}
    </IndustrialCard>
  );
}
