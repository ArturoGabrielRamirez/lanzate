import { MAX_IMPORT_ROWS, REQUIRED_IMPORT_FIELDS } from '@/features/product-import/constants/product-import.constants';
import type {
  ParseProductImportOptions,
  ProductImportParseResult,
} from '@/features/product-import/types/product-import.types';
import { buildImportDrafts } from '@/features/product-import/utils/build-import-drafts';
import { detectImportPlatform } from '@/features/product-import/utils/detect-import-platform';
import { findIgnoredColumns } from '@/features/product-import/utils/find-ignored-columns';
import { mapImportColumns } from '@/features/product-import/utils/map-import-columns';
import { parseCsv } from '@/features/product-import/utils/parse-csv';

/**
 * Reads a product file's text end to end: CSV -> columns -> products.
 * Returns a reason instead of throwing when the file cannot be imported as a whole.
 */
export function parseProductImport(text: string, options: ParseProductImportOptions = {}): ProductImportParseResult {
  const { delimiter, rows } = parseCsv(text);
  if (rows.length < 2) return { ok: false, reason: 'EMPTY_FILE' };

  const [headers, ...dataRows] = rows;
  if (dataRows.length > MAX_IMPORT_ROWS) {
    return { ok: false, reason: 'TOO_MANY_ROWS', rows: dataRows.length };
  }

  const fields = options.fields ?? mapImportColumns(headers).fields;
  const missing = REQUIRED_IMPORT_FIELDS.filter((field) => !fields.includes(field));
  if (missing.length > 0) {
    return { ok: false, reason: 'MISSING_COLUMNS', missing, headers, fields, dataRows };
  }

  // A Tienda Nube file leaves the stock empty for unlimited stock: its meaning is its platform's, not Lanzate's
  const platform = detectImportPlatform(headers);
  const emptyStockIsUnlimited = options.emptyStockIsUnlimited ?? platform === 'tiendanube';

  return {
    ok: true,
    delimiter,
    headers,
    fields,
    platform,
    ignoredColumns: findIgnoredColumns(headers, dataRows),
    ...buildImportDrafts(dataRows, fields, { ...options, emptyStockIsUnlimited }),
  };
}
