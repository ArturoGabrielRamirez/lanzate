import type {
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
  onActivate: () => void;
  onDownloadReport: () => void;
}

export interface ImportProgressStepProps {
  progress: ImportProgress;
  /** True once the person pressed "Detener": the chunk in flight still finishes. */
  stopping: boolean;
}
