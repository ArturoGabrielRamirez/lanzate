import { MAX_IMPORT_ROWS, REQUIRED_IMPORT_FIELDS } from '@/features/product-import/constants/product-import.constants';
import type {
  BuildImportOptions,
  ImportColumnFields,
  ProductImportParseResult,
} from '@/features/product-import/types/product-import.types';
import { buildImportDrafts } from '@/features/product-import/utils/build-import-drafts';
import { mapImportColumns } from '@/features/product-import/utils/map-import-columns';
import { parseCsv } from '@/features/product-import/utils/parse-csv';


interface ParseProductImportOptions extends BuildImportOptions {
  /** Column mapping chosen by the user; when omitted it is detected from the header. */
  fields?: ImportColumnFields;
}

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

  return {
    ok: true,
    delimiter,
    headers,
    fields,
    ...buildImportDrafts(dataRows, fields, options),
  };
}
