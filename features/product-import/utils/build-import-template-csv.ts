import {
  IMPORT_TEMPLATE_EXAMPLE_ROWS,
  IMPORT_TEMPLATE_HEADERS,
} from '@/features/product-import/constants/product-import-ui.constants';
import { buildCsvText } from '@/features/product-import/utils/csv-text';

/** The downloadable Lanzate template: the header the importer understands plus example rows. */
export function buildImportTemplateCsv(): string {
  return buildCsvText([[...IMPORT_TEMPLATE_HEADERS], ...IMPORT_TEMPLATE_EXAMPLE_ROWS]);
}
