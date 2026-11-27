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

import { AlertTriangle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useLocale } from 'next-intl';
import { useEffect } from 'react';

import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Button } from '@/features/global/components/button/button';
import { Spinner } from '@/features/global/components/spinner/spinner';
import { Text } from '@/features/global/components/typography/text/text';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { useCountdown } from '@/features/profile/hooks/use-countdown';
import type { DeletionCountdownProps, DeletionUrgencyLevel, TimeBlockProps } from '@/features/profile/types/deletion.types';

// ── Colour helpers ────────────────────────────────────────────────────────────

function getUrgencyTextClass(level: DeletionUrgencyLevel): string {
  switch (level) {
    case 'alarm':
    case 'critical': return 'text-red-400';
    case 'orange': return 'text-orange-400';
    case 'warning': return 'text-yellow-400';
    case 'normal': return 'text-blue-400';
    default: return 'text-muted-foreground';
  }
}

function getUrgencyBorderClass(level: DeletionUrgencyLevel): string {
  switch (level) {
    case 'alarm':
    case 'critical': return 'border-red-500/40';
    case 'orange': return 'border-orange-500/40';
    case 'warning': return 'border-yellow-500/40';
    case 'normal': return 'border-blue-500/30';
    default: return 'border-border';
  }
}

function getUrgencyBgClass(level: DeletionUrgencyLevel): string {
  switch (level) {
    case 'alarm':
    case 'critical': return 'bg-red-500/5';
    case 'orange': return 'bg-orange-500/5';
    case 'warning': return 'bg-yellow-500/5';
    case 'normal': return 'bg-blue-500/5';
    default: return 'bg-card';
  }
}

// ── Sub-component ─────────────────────────────────────────────────────────────

function TimeBlock({ value, label, urgencyLevel }: TimeBlockProps) {
  const textClass = getUrgencyTextClass(urgencyLevel);

  return (
    <div className="flex flex-col items-center gap-1">
      <span className={`text-3xl font-bold tabular-nums ${textClass}`}>
        {String(value).padStart(2, '0')}
      </span>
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

  const borderClass = getUrgencyBorderClass(urgencyLevel);
  const bgClass = getUrgencyBgClass(urgencyLevel);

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

  if (isExpired) {
    return (
      <div className="rounded-lg border border-red-500/40 bg-red-500/5 p-6 space-y-5">
        <h3 className="text-base font-semibold text-foreground">
          {t('countdown.title')}
        </h3>
        <div className="flex flex-col items-center gap-3 py-4">
          <Spinner size="lg" className="text-destructive" />
          <Text size="xs" tone="destructive" weight="medium" align="center">
            {t('countdown.processingDeletion')}
          </Text>
          <Text size="caption" align="center">
            {t('countdown.processingSubtext')}
          </Text>
        </div>
        <Button variant="destructive" className="w-full" onClick={onCancelClick}>
          {t('countdown.cancelButton')}
        </Button>
      </div>
    );
  }

  return (
    <div className={`rounded-lg border p-6 space-y-5 ${borderClass} ${bgClass}`}>
      {/* Title */}
      <h3 className="text-base font-semibold text-foreground">
        {t('countdown.title')}
      </h3>

      {/* Alarm-level alert */}
      {urgencyLevel === 'alarm' && (
        <BaseSurface variant="destructive" padding="sm" rounded="sm" role="alert" className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
          <Text size="xs" tone="destructive" weight="medium">
            {t('countdown.alarmAlert')}
          </Text>
        </BaseSurface>
      )}

      {/* Countdown blocks */}
      <div className="flex items-center justify-center gap-6 py-2">
        <TimeBlock value={timeLeft.days} label={t('countdown.days')} urgencyLevel={urgencyLevel} />
        <span className={`text-2xl font-bold ${getUrgencyTextClass(urgencyLevel)}`}>:</span>
        <TimeBlock value={timeLeft.hours} label={t('countdown.hours')} urgencyLevel={urgencyLevel} />
        <span className={`text-2xl font-bold ${getUrgencyTextClass(urgencyLevel)}`}>:</span>
        <TimeBlock value={timeLeft.minutes} label={t('countdown.minutes')} urgencyLevel={urgencyLevel} />
        <span className={`text-2xl font-bold ${getUrgencyTextClass(urgencyLevel)}`}>:</span>
        <TimeBlock value={timeLeft.seconds} label={t('countdown.seconds')} urgencyLevel={urgencyLevel} />
      </div>

      {/* Scheduled date */}
      <Text size="xs" align="center">
        {t('countdown.scheduledFor', { date: formattedDate })}
      </Text>

      {/* Cancel button — always visible */}
      <Button variant="destructive" className="w-full" onClick={onCancelClick}>
        {t('countdown.cancelButton')}
      </Button>
    </div>
  );
}
