import { ACTIVITY_LOG_CSV_COLUMNS } from '@/features/activity-log/constants/activity-log-export.constants';
import type { ActivityLogEntry, ActivityLogTranslator } from '@/features/activity-log/types';
import { resolveActivityDetailText } from '@/features/activity-log/utils/resolve-activity-detail-text';
import { buildCsv } from '@/features/global/utils/build-csv';
import { formatDisplayDateTime } from '@/features/global/utils/format-display-date';

/** A translated label, or the raw value when the catalog has no key for it (an entity or action added later). */
function labelOf(translator: ActivityLogTranslator, group: string, value: string): string {
  return translator.has(`${group}.${value}`) ? translator.t(`${group}.${value}`) : value;
}

/**
 * The activity log as CSV: a header and one line per entry. Dates are `dd/MM/yyyy HH:mm` in the
 * store time zone; the user, action, entity and detail read like the row shows them (an
 * anonymized user keeps its `deletedUser` label, never the scrubbed username); a missing entity
 * name or detail is an empty cell. Every cell goes through `buildCsv`, which neutralizes
 * formula-looking text such as a username or a description.
 */
export function buildActivityLogCsv(entries: ActivityLogEntry[], translator: ActivityLogTranslator): string {
  const header = ACTIVITY_LOG_CSV_COLUMNS.map((column) => translator.t(`export.columns.${column}`));
  const lines = entries.map((entry) => [
    entry.id,
    formatDisplayDateTime(entry.createdAt),
    entry.user.isAnonymized ? translator.t('deletedUser') : entry.user.username,
    labelOf(translator, 'actions', entry.action),
    labelOf(translator, 'entityTypes', entry.entityType),
    entry.entityName ?? '',
    entry.entityId ?? '',
    resolveActivityDetailText(entry, translator) ?? '',
  ]);
  return buildCsv(header, lines);
}
