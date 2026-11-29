/** Columns of the shift history CSV, in order; each one's header is `store.cashRegisters.history.export.columns.<key>`. */
export const CASH_SHIFTS_CSV_COLUMNS = [
  'id',
  'closedAt',
  'openedAt',
  'register',
  'branch',
  'cashier',
  'expected',
  'counted',
  'closingDifference',
  'adjustments',
  'explainedDifference',
  'flags',
] as const;

/** The file is named `<prefix>-YYYY-MM-DD.csv` (day in the store time zone). */
export const CASH_SHIFTS_CSV_FILENAME_PREFIX = 'turnos-de-caja';

/** Separator of the status flags inside their one cell. */
export const CASH_SHIFTS_CSV_FLAGS_SEPARATOR = ' / ';
