import type {
  ImportReportLabels,
  ImportReportRow,
} from '@/features/product-import/types/product-import-ui.types';
import { buildCsvText } from '@/features/product-import/utils/csv-text';

/** The downloadable report: one line per dropped row, warning or product the server did not create, by line of the file. */
export function buildImportReportCsv(rows: readonly ImportReportRow[], labels: ImportReportLabels): string {
  const sorted = [...rows].sort((a, b) => a.line - b.line);
  return buildCsvText([
    [labels.line, labels.kind, labels.product, labels.detail],
    ...sorted.map((row) => [String(row.line), labels.kinds[row.kind], row.productName, row.message]),
  ]);
}
