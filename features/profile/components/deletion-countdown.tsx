/**
 * DeletionCountdown Component
 *
 * Renders an animated countdown (days / hours / minutes / seconds) toward the
 * scheduled account deletion date. Colour-codes the display using the
 * urgencyLevel returned by useCountdown.
 *
 * Always renders a "Cancelar eliminación" button to open the cancel modal.
 * When urgencyLevel is 'alarm' (< 60 min), an additional critical alert is shown.
 */

'use client';

import { AlertTriangle, CalendarClock } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect } from 'react';

import { Badge } from '@/features/global/components/badge/badge';
import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Button } from '@/features/global/components/button/button';
import { Item } from '@/features/global/components/item/item';
import { SettingsSection } from '@/features/global/components/settings-section';
import { Spinner } from '@/features/global/components/spinner/spinner';
import { Text } from '@/features/global/components/typography/text/text';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { DELETION_URGENCY_TONE } from '@/features/profile/constants/deletion.constants';
import { useCountdown } from '@/features/profile/hooks/use-countdown';
import type { DeletionCountdownProps, TimeBlockProps } from '@/features/profile/types/deletion.types';

// ── Sub-component ─────────────────────────────────────────────────────────────

function TimeBlock({ value, label, urgencyLevel }: TimeBlockProps) {
  return (
    <div className="flex min-w-16 flex-col items-center gap-1">
      <Text as="span" size="inherit" tone={DELETION_URGENCY_TONE[urgencyLevel]} mono tabular weight="bold" className="text-3xl">
        {String(value).padStart(2, '0')}
      </Text>
      <Typography as="span" variant="eyebrow" className="text-xs">
        {label}
      </Typography>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export function DeletionCountdown({ deletionScheduledAt, onCancelClick, onExpired }: DeletionCountdownProps) {
  const t = useTranslations('profile.dangerZone');
  const locale = useLocale();
  const { timeLeft, isExpired, urgencyLevel } = useCountdown(deletionScheduledAt);

  useEffect(() => {
    if (isExpired) onExpired?.();
  }, [isExpired, onExpired]);

  // timeZone: 'UTC' pinned explicitly (and labelled below) so this can
  // never disagree with the date DeletionRequestedEmail sent on day 0 —
  // deletionScheduledAt is itself anchored to a UTC cron window
  // (calculateScheduledDeletionDate), unlike the browser's local zone,
  // which depends on wherever the viewer happens to be
  // (docs/account-store-branch-lifecycle.md §7, #36).
  const formattedDate = `${deletionScheduledAt.toLocaleDateString(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  })} (UTC)`;

  const cancelButton = (
    <div className="flex justify-end p-3">
      <Button size="sm" onClick={onCancelClick} data-settings-save>
        {t('countdown.cancelButton')}
      </Button>
    </div>
  );

  return (
    <SettingsSection
      destructive
      tag={t('tag')}
      title={t('countdown.title')}
      description={t('countdown.subtitle')}
      status={<Badge variant="danger">{t('countdown.badge')}</Badge>}
      footer={cancelButton}
    >
      {isExpired ? (
        <div className="flex flex-col items-center gap-3 py-6">
          <Spinner size="lg" className="text-destructive" />
          <Text size="xs" tone="destructive" weight="medium" align="center">
            {t('countdown.processingDeletion')}
          </Text>
          <Text size="caption" align="center">
            {t('countdown.processingSubtext')}
          </Text>
        </div>
      ) : (
        <>
          {urgencyLevel === 'alarm' && (
            <BaseSurface variant="destructive" padding="sm" rounded="sm" role="alert" className="my-1 flex items-start gap-3">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
              <Text size="xs" tone="destructive" weight="medium">
                {t('countdown.alarmAlert')}
              </Text>
            </BaseSurface>
          )}

          <div role="timer" aria-label={t('countdown.remainingLabel')} className="flex items-center justify-center gap-4 py-4">
            <TimeBlock value={timeLeft.days} label={t('countdown.days')} urgencyLevel={urgencyLevel} />
            <Text as="span" size="inherit" tone={DELETION_URGENCY_TONE[urgencyLevel]} className="text-2xl">:</Text>
            <TimeBlock value={timeLeft.hours} label={t('countdown.hours')} urgencyLevel={urgencyLevel} />
            <Text as="span" size="inherit" tone={DELETION_URGENCY_TONE[urgencyLevel]} className="text-2xl">:</Text>
            <TimeBlock value={timeLeft.minutes} label={t('countdown.minutes')} urgencyLevel={urgencyLevel} />
            <Text as="span" size="inherit" tone={DELETION_URGENCY_TONE[urgencyLevel]} className="text-2xl">:</Text>
            <TimeBlock value={timeLeft.seconds} label={t('countdown.seconds')} urgencyLevel={urgencyLevel} />
          </div>

          <Item
            variant="ghost"
            rounded="none"
            padding="none"
            size="sm"
            icon={<CalendarClock />}
            iconVariant="destructive" iconSize="xs" iconRounded="control"
            label={t('countdown.scheduledLabel')}
            suffix={<Text size="sm" mono tabular weight="normal">{formattedDate}</Text>}
          />
        </>
      )}
    </SettingsSection>
  );
}
