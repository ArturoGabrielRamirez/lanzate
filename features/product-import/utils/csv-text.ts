import { IMPORT_FILE_DELIMITER } from '@/features/product-import/constants/product-import-ui.constants';

/** UTF-8 byte order mark: Excel needs it to open a UTF-8 CSV with the accents right. */
const BOM = '﻿';

function escapeCell(cell: string): string {
  // A cell starting with = + - @ is read as a formula by spreadsheets: a leading quote keeps it as text
  const safe = /^[=+@]/.test(cell) ? `'${cell}` : cell;
  return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Builds CSV text (`;` separated, BOM first, CRLF lines) from rows of cells. */
export function buildCsvText(rows: readonly (readonly string[])[]): string {
  return BOM + rows.map((row) => row.map(escapeCell).join(IMPORT_FILE_DELIMITER)).join('\r\n') + '\r\n';
}
