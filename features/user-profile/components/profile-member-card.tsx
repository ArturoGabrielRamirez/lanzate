'use client';

import { Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/features/global/components/button/button';
import { IndustrialCard } from '@/features/global/components/industrial-card';
import { Text } from '@/features/global/components/typography/text/text';
import { EditProfileDialog } from '@/features/user-profile/components/edit-profile-dialog';
import type { ProfileMemberCardProps } from '@/features/user-profile/types';

/**
 * First card of the profile's strip: "Member since" with the date on the right of the plate, and as its
 * content the person's bio in quotes. With no bio it is never left empty:
 * - the owner gets an invitation that opens the edit dialog;
 * - a visitor gets a count of what the person has done (reviews, purchases, stores), when the owner lets
 *   them see their activity and there is something to count;
 * - otherwise a neutral line.
 */
export function ProfileMemberCard({ label, since, bio, owner, activitySummary }: ProfileMemberCardProps) {
  const t = useTranslations('userProfile.memberCard');

  const summary = activitySummary
    ? [
        activitySummary.reviews > 0 && t('summaryReviews', { count: activitySummary.reviews }),
        activitySummary.purchases > 0 && t('summaryPurchases', { count: activitySummary.purchases }),
        activitySummary.stores > 0 && t('summaryStores', { count: activitySummary.stores }),
      ]
        .filter(Boolean)
        .join(' · ')
    : '';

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
      ) : owner ? (
        <EditProfileDialog
          user={owner}
          trigger={
            <Button variant="ghost" size="sm" startIcon={<Pencil className="h-3.5 w-3.5" />} className="-ml-2 w-fit">
              {t('addBio')}
            </Button>
          }
        />
      ) : summary ? (
        <Text size="sm" tone="inherit" weight="normal" clamp={3}>
          {summary}
        </Text>
      ) : (
        <Text size="sm">{t('noBio')}</Text>
      )}
    </IndustrialCard>
  );
}
