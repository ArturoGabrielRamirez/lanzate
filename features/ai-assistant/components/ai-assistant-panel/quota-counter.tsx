"use client";

/**
 * QuotaCounter Component
 *
 * Displays the user's remaining message count for the current billing period.
 * Shown above the chat input so users can monitor their quota at a glance.
 *
 * Rendering rules:
 * - Hidden when `quotaStatus` is null (data is still loading)
 * - Hidden when `quotaStatus.limit === 0` (unlimited or plan has no cap)
 * - Renders in muted text when remaining > 5, warning orange when ≤ 5
 */

import { useTranslations } from 'next-intl';

import type { QuotaCounterProps } from '@/features/ai-assistant/types/ai-assistant.types';
import { cn } from '@/features/shadcn/utils/cn';

export function QuotaCounter({ quotaStatus }: QuotaCounterProps) {
  const t = useTranslations('aiAssistant');

  // Hidden when loading or plan has no limit
  if (!quotaStatus || quotaStatus.limit === 0) {
    return null;
  }

  const isLow = quotaStatus.remaining <= 5;

  return (
    <p
      className={cn(
        'text-xs px-3 py-1 text-right',
        isLow ? 'text-orange-500 dark:text-orange-400' : 'text-muted-foreground',
      )}
      aria-live="polite"
    >
      {t('quotaRemaining', { remaining: quotaStatus.remaining })}
    </p>
  );
}
