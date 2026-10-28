'use client';

import { useTranslations } from 'next-intl';

import type { ActivityLogEntry } from '@/features/activity-log/types';
import { getActivityDetail } from '@/features/activity-log/utils/activity-detail';

/**
 * The detail line of an activity-log entry in the current language: the translated
 * `detail` (new entries or known old ones), otherwise the raw `details` text, otherwise null.
 * A `fields` param is a comma-separated list of field ids, each translated through `activityLog.fields`.
 */
export function useActivityDetailText(entry: Pick<ActivityLogEntry, 'details' | 'metadata'>): string | null {
  const t = useTranslations('activityLog');
  const tFields = useTranslations('activityLog.fields');
  const detail = getActivityDetail(entry.details, entry.metadata);

  if (!detail) return entry.details;

  const params = { ...detail.params } as Record<string, string | number>;
  if (typeof params.fields === 'string') {
    params.fields = params.fields
      .split(',')
      .map((id) => (tFields.has(id as never) ? tFields(id as never) : id))
      .join(', ');
  }

  return t.has(`details.${detail.key}` as never) ? t(`details.${detail.key}` as never, params as never) : entry.details;
}
