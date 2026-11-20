import type { ImportReportDescribers, ImportReportRow, ImportReportSources } from '@/features/product-import/types/product-import-ui.types';

/** Joins everything worth reporting (dropped rows, warnings, products the server did not create) as report lines. */
export function buildImportReportRows(sources: ImportReportSources, describe: ImportReportDescribers): ImportReportRow[] {
  return [
    ...sources.errors.map((issue): ImportReportRow => ({
      line: issue.rowNumber,
      kind: 'error',
      productName: '',
      message: describe.issue(issue),
    })),
    ...sources.warnings.map((issue): ImportReportRow => ({
      line: issue.rowNumber,
      kind: 'warning',
      productName: '',
      message: describe.issue(issue),
    })),
    ...sources.failures.map((failure): ImportReportRow => ({
      line: failure.line,
      kind: 'failure',
      productName: failure.productName,
      message: describe.failure(failure),
    })),
  ];
}
