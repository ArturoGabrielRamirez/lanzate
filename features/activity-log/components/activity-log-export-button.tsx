'use client';

import { useTranslations } from 'next-intl';
import { parseAsString, useQueryStates } from 'nuqs';

import { exportActivityLogCsvAction } from '@/features/activity-log/actions/export-activity-log-csv.action';
import { ACTIVITY_LOG_DEFAULTS } from '@/features/activity-log/constants';
import type { ActivityLogExportButtonProps, ActivityLogFilters } from '@/features/activity-log/types';
import { ExportCsvButton } from '@/features/global/components/export-csv-button/export-csv-button';

/**
 * "Exportar CSV" of the history toolbar: exports with the filters the list shows right now (the
 * search, the type and the date range of the URL, not the page), so the file matches the screen.
 */
export function ActivityLogExportButton({ storeId }: ActivityLogExportButtonProps) {
  const t = useTranslations('activityLog.export');
  const [params] = useQueryStates({
    search: parseAsString.withDefault(ACTIVITY_LOG_DEFAULTS.SEARCH),
    entityType: parseAsString.withDefault(ACTIVITY_LOG_DEFAULTS.ENTITY_TYPE),
    dateFrom: parseAsString.withDefault(ACTIVITY_LOG_DEFAULTS.DATE_FROM),
    dateTo: parseAsString.withDefault(ACTIVITY_LOG_DEFAULTS.DATE_TO),
  });

  function currentFilters(): ActivityLogFilters {
    return {
      ...(params.search && { search: params.search }),
      ...(params.entityType && { entityType: params.entityType }),
      ...(params.dateFrom && { dateFrom: params.dateFrom }),
      ...(params.dateTo && { dateTo: params.dateTo }),
    };
  }

  return <ExportCsvButton label={t('label')} onExport={() => exportActivityLogCsvAction(storeId, currentFilters())} />;
}
