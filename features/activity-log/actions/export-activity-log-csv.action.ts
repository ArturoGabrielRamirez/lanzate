'use server';

import { getTranslations } from 'next-intl/server';

import { ACTIVITY_LOG_CSV_FILENAME_PREFIX } from '@/features/activity-log/constants/activity-log-export.constants';
import { getActivityLogsData } from '@/features/activity-log/data/get-activity-logs.data';
import { getActivityLogsSchema } from '@/features/activity-log/schemas/get-activity-logs.schema';
import type { ActivityLogEntry, ActivityLogFilters } from '@/features/activity-log/types';
import { buildActivityLogCsv } from '@/features/activity-log/utils/build-activity-log-csv';
import { requireAuth } from '@/features/auth/utils';
import { EXPORT_MAX_ROWS, EXPORT_PAGE_SIZE } from '@/features/global/constants/export.constants';
import type { ExportCsvResult } from '@/features/global/types/export-csv-button.types';
import { formatDateInTimeZone } from '@/features/global/utils/time-zone';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Export Activity Log CSV Action
 *
 * The history as a CSV file with the filters the list has on screen. Same rules as the history
 * page: the owner, or an employee with `can_view_reports`; anyone else (a stranger, a user of
 * another store, an employee without the permission) gets `{ error }` and nothing is read. The
 * rows are read in pages of `EXPORT_PAGE_SIZE` through the same data function as the list, with
 * the same schema; when the filters match more than `EXPORT_MAX_ROWS` it answers an error asking
 * to narrow them instead of writing a partial file.
 */
export async function exportActivityLogCsvAction(storeId: string, filters: ActivityLogFilters): Promise<ExportCsvResult> {
  const t = await getTranslations();
  try {
    const { dbUser } = await requireAuth();
    const validated = await getActivityLogsSchema.validate(
      { ...filters, storeId, page: 1, pageSize: EXPORT_PAGE_SIZE },
      { abortEarly: false, stripUnknown: true },
    );

    await requireStoreAccessForAction(validated.storeId, dbUser.id, 'can_view_reports');

    const entries: ActivityLogEntry[] = [];
    for (let page = 1; ; page++) {
      const result = await getActivityLogsData({ ...validated, page, pageSize: EXPORT_PAGE_SIZE });
      if (result.total > EXPORT_MAX_ROWS) {
        return { error: t('activityLog.export.tooMany', { max: EXPORT_MAX_ROWS }) };
      }
      entries.push(...result.entries);
      if (result.entries.length === 0 || entries.length >= result.total) break;
    }

    return {
      filename: `${ACTIVITY_LOG_CSV_FILENAME_PREFIX}-${formatDateInTimeZone(new Date())}.csv`,
      csv: buildActivityLogCsv(entries, {
        t: (key, values) => t(`activityLog.${key}`, values),
        has: (key) => t.has(`activityLog.${key}`),
      }),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : null;
    return { error: translateMessageKey(message, (key, values) => t(key, values), t('global.errors.unexpected')) };
  }
}
