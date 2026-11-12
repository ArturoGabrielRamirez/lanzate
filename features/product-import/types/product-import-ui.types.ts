import type {
  ImportIssue,
  ImportProductFailureCode,
  ProductImportContext,
  ProductImportParseResult,
} from '@/features/product-import/types/product-import.types';
import type { InitialStockBranchOption } from '@/features/products/types/initial-stock-branch-field.types';

export type ImportDialogStage = 'pick' | 'preview' | 'importing' | 'done';

/** Why a file could not even be read, before any row was looked at. */
export type ImportFileProblem = 'EXCEL_NOT_SUPPORTED' | 'NOT_A_CSV' | 'TOO_BIG' | 'UNREADABLE';

/** A product the server did not create, with the line of the file where it started. */
export interface ImportFailure {
  productName: string;
  line: number;
  code: ImportProductFailureCode;
}

export interface ImportRunSummary {
  created: number;
  skipped: number;
  failed: number;
  createdIds: string[];
  failures: ImportFailure[];
  /** True when the user stopped the import before the last chunk. */
  stopped: boolean;
}

export interface ImportProgress {
  processed: number;
  total: number;
}

/** One line of the downloadable report: a dropped row, a warning, or a product the server did not create. */
export interface ImportReportRow {
  line: number;
  kind: 'error' | 'warning' | 'failure';
  productName: string;
  message: string;
}

export interface ImportReportLabels {
  line: string;
  kind: string;
  product: string;
  detail: string;
  kinds: Record<ImportReportRow['kind'], string>;
}

export interface ProductImportContentProps {
  storeId: string;
  onGoBack: () => void;
  onCancel: () => void;
}

export interface ImportedDraftsBannerProps {
  storeId: string;
  canActivate: boolean;
}

export type ImportFileState =
  | { status: 'empty' }
  | { status: 'problem'; problem: ImportFileProblem }
  | { status: 'rejected'; reason: Exclude<ProductImportParseResult, { ok: true }> }
  | { status: 'ready'; fileName: string; result: Extract<ProductImportParseResult, { ok: true }> };

export type { ProductImportContext };

export interface ImportIssueListProps {
  title: string;
  rows: ImportReportRow[];
  tone: 'danger' | 'warning';
}

export interface ImportPickStepProps {
  /** Null while the store's data is still loading. */
  context: ProductImportContext | null;
  contextFailed: boolean;
  fileState: ImportFileState;
  isReading: boolean;
  branches: InitialStockBranchOption[];
  stockBranchId: string | null;
  onBranchChange: (branchId: string) => void;
  onFile: (file: File) => void;
}

export interface ImportPreviewStepProps {
  fileName: string;
  result: Extract<ProductImportParseResult, { ok: true }>;
  context: ProductImportContext;
  branchName: string | null;
  errorRows: ImportReportRow[];
  warningRows: ImportReportRow[];
  onDownloadReport: () => void;
}

export interface ImportDoneStepProps {
  summary: ImportRunSummary;
  runFailed: boolean;
  reportRows: ImportReportRow[];
  canActivate: boolean;
  isActivating: boolean;
  /** How many products "Activar todos" turned on; null until it has run. The button then says so. */
  activatedCount: number | null;
  onActivate: () => void;
  onDownloadReport: () => void;
}

export interface ImportProgressStepProps {
  progress: ImportProgress;
  /** True once the person pressed "Detener": the chunk in flight still finishes. */
  stopping: boolean;
}

/** What the preview table shows of a product: how many variants, the price range and the stock it will load. */
export interface ImportProductSummary {
  variantCount: number;
  minPrice: number;
  maxPrice: number;
  totalStock: number;
  /** SKU of the first variant (the only one of a simple product). */
  firstSku: string;
  /** How many variants got their SKU generated because the file had none. */
  generatedSkuCount: number;
  /** How many variants have unlimited stock (their units are not counted in `totalStock`). */
  unlimitedVariantCount: number;
}

/** Everything a report can list: rows left out, warnings, and products the server did not create. */
export interface ImportReportSources {
  errors: readonly ImportIssue[];
  warnings: readonly ImportIssue[];
  failures: readonly ImportFailure[];
}

export interface ImportReportDescribers {
  issue: (issue: ImportIssue) => string;
  failure: (failure: ImportFailure) => string;
}
