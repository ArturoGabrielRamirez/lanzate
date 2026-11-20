import { IMPORT_FILE_DELIMITER } from '@/features/product-import/constants/product-import-ui.constants';

function escapeCell(cell: string): string {
  // A cell starting with = + - @ is read as a formula by spreadsheets: a leading quote keeps it as text
  const safe = /^[=+@]/.test(cell) ? `'${cell}` : cell;
  return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/**
 * Builds CSV text (`;` separated, CRLF lines) from rows of cells. The first line is `sep=;`, which Excel reads to
 * split the columns whatever its regional list separator is (without it, an Excel set up with `,` puts the whole
 * line in column A and cuts the rows at every decimal comma). The importer skips that line.
 *
 * There is no byte order mark: with `sep=` on the first line Excel ignores it and reads UTF-8 as ANSI (accents
 * come out as "Ã³"). The download encodes the text as Windows-1252 instead (`downloadCsvFile`), which is what
 * Excel in Spanish assumes, and the importer reads back (`decodeImportFile`).
 */
export function buildCsvText(rows: readonly (readonly string[])[]): string {
  return `sep=${IMPORT_FILE_DELIMITER}\r\n` + rows.map((row) => row.map(escapeCell).join(IMPORT_FILE_DELIMITER)).join('\r\n') + '\r\n';
}
