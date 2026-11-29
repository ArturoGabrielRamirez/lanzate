/** Grid templates shared by the expiry tables' headers and rows. */
export const EXPIRY_REPORT_ROW_GRID_CLASSNAME = 'md:grid-cols-[2fr_1fr_1fr_1.5fr_160px]';

/** Row of the "Sin seguimiento" list: product and the activate button. */
export const EXPIRY_UNTRACKED_ROW_GRID_CLASSNAME = 'md:grid-cols-[1fr_160px]';

/** Number of columns of BatchTable (product, variant, branch, code, quantity, status, expiry, received, actions); its skeleton draws as many. */
export const BATCH_TABLE_COLUMNS = 9;

/** Placeholder rows the batch list skeleton draws while the list loads. */
export const BATCH_SKELETON_ROWS = 5;

export const EXPIRY_TRACKED_ROW_GRID_CLASSNAME =
  'md:grid-cols-[2fr_80px_120px_220px] xl:grid-cols-[2fr_80px_120px_140px_220px]';

/** Cards the batches loading state draws on a phone (at most). */
export const BATCH_CARD_SKELETON_ROWS = 3;

/** Placeholder rows the loading state of the lists of the expiry page draws. */
export const EXPIRY_LIST_SKELETON_ROWS = 6;
