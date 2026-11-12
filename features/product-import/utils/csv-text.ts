import { IMPORT_CSV_BOM, IMPORT_FILE_DELIMITER } from '@/features/product-import/constants/product-import-ui.constants';

function escapeCell(cell: string): string {
  // A cell starting with = + - @ is read as a formula by spreadsheets: a leading quote keeps it as text
  const safe = /^[=+@]/.test(cell) ? `'${cell}` : cell;
  return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Builds CSV text (`;` separated, BOM first, CRLF lines) from rows of cells. */
export function buildCsvText(rows: readonly (readonly string[])[]): string {
  return IMPORT_CSV_BOM + rows.map((row) => row.map(escapeCell).join(IMPORT_FILE_DELIMITER)).join('\r\n') + '\r\n';
}
