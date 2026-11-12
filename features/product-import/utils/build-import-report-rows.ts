import type { ImportFailure, ImportReportRow } from '@/features/product-import/types/product-import-ui.types';
import type { ImportIssue } from '@/features/product-import/types/product-import.types';

interface ReportSources {
  errors: readonly ImportIssue[];
  warnings: readonly ImportIssue[];
  failures: readonly ImportFailure[];
}

interface ReportDescribers {
  issue: (issue: ImportIssue) => string;
  failure: (failure: ImportFailure) => string;
}

/** Joins everything worth reporting (dropped rows, warnings, products the server did not create) as report lines. */
export function buildImportReportRows(sources: ReportSources, describe: ReportDescribers): ImportReportRow[] {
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
