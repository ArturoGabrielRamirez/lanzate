/** Most rows a list export writes; past this the export action answers with an error. */
export const EXPORT_MAX_ROWS = 5000

/** Rows read per database page while an export collects its rows. */
export const EXPORT_PAGE_SIZE = 100
