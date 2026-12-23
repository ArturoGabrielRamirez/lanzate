import type { ActivityLogEntry, ActivityLogTranslator } from '@/features/activity-log/types';
import { getActivityDetail } from '@/features/activity-log/utils/activity-detail';

/**
 * The detail line of an activity-log entry in the language of `translator`: the translated
 * `detail` (new entries or known old ones), otherwise the raw `details` text, otherwise null.
 * A `fields` param is a comma-separated list of field ids, each translated through `fields.*`.
 * Shared by the row (through its hook) and the CSV export, so both write the same sentence.
 */
export function resolveActivityDetailText(
  entry: Pick<ActivityLogEntry, 'details' | 'metadata'>,
  { t, has }: ActivityLogTranslator,
): string | null {
  const detail = getActivityDetail(entry.details, entry.metadata);

  if (!detail) return entry.details;

  const params = { ...detail.params } as Record<string, string | number>;
  if (typeof params.fields === 'string') {
    params.fields = params.fields
      .split(',')
      .map((id) => (has(`fields.${id}`) ? t(`fields.${id}`) : id))
      .join(', ');
  }

  return has(`details.${detail.key}`) ? t(`details.${detail.key}`, params) : entry.details;
}
