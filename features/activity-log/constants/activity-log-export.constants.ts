/** Columns of the activity log CSV, in order; each one's header is `activityLog.export.columns.<key>`. */
export const ACTIVITY_LOG_CSV_COLUMNS = [
  'id',
  'date',
  'user',
  'action',
  'entityType',
  'entityName',
  'entityId',
  'details',
] as const;

/** The file is named `<prefix>-YYYY-MM-DD.csv` (day in the store time zone). */
export const ACTIVITY_LOG_CSV_FILENAME_PREFIX = 'historial';
