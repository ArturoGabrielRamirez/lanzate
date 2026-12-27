'use client';

import { useTranslations } from 'next-intl';

import type { ActivityLogEntry } from '@/features/activity-log/types';
import { resolveActivityDetailText } from '@/features/activity-log/utils/resolve-activity-detail-text';

/**
 * The detail line of an activity-log entry in the current language: the translated
 * `detail` (new entries or known old ones), otherwise the raw `details` text, otherwise null.
 */
export function useActivityDetailText(entry: Pick<ActivityLogEntry, 'details' | 'metadata'>): string | null {
  const t = useTranslations('activityLog');

  return resolveActivityDetailText(entry, {
    t: (key, values) => t(key as never, values as never),
    has: (key) => t.has(key as never),
  });
}
