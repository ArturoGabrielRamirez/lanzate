import {
  IMPORT_PROMOTIONAL_PRICE_ALIASES,
  IMPORT_UNSUPPORTED_COLUMN_ALIASES,
} from '@/features/product-import/constants/product-import.constants';
import type { ImportIgnoredColumn } from '@/features/product-import/types/product-import.types';
import { normalizeImportHeader } from '@/features/product-import/utils/map-import-columns';

/**
 * The columns of the file that Lanzate does not import and that have data in at least one row, so the preview
 * can say they were left out. A column with no data is not worth a notice.
 */
export function findIgnoredColumns(headers: readonly string[], dataRows: readonly string[][]): ImportIgnoredColumn[] {
  const promotional: readonly string[] = IMPORT_PROMOTIONAL_PRICE_ALIASES;
  const unsupported: readonly string[] = IMPORT_UNSUPPORTED_COLUMN_ALIASES;
  const found: ImportIgnoredColumn[] = [];

  headers.forEach((header, column) => {
    const normalized = normalizeImportHeader(header);
    const reason = promotional.includes(normalized)
      ? 'PROMOTIONAL_PRICE'
      : unsupported.includes(normalized)
        ? 'NOT_SUPPORTED'
        : null;
    if (!reason) return;
    if (dataRows.some((row) => (row[column] ?? '').trim() !== '')) found.push({ header: header.trim(), reason });
  });

  return found;
}
