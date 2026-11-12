import type {
  IMPORT_DELIMITERS,
  IMPORT_FIELD_ALIASES,
  IMPORT_OPTION_INDEXES,
} from '@/features/product-import/constants/product-import.constants';

export type ImportDelimiter = (typeof IMPORT_DELIMITERS)[number];

export type ImportOptionIndex = (typeof IMPORT_OPTION_INDEXES)[number];

/** A column of the file that the importer understands. */
export type ImportField =
  | keyof typeof IMPORT_FIELD_ALIASES
  | `optionName${ImportOptionIndex}`
  | `optionValue${ImportOptionIndex}`;

/** One entry per header column: the field it maps to, or `null` when it is ignored. */
export type ImportColumnFields = (ImportField | null)[];

export interface ImportColumnMapping {
  fields: ImportColumnFields;
  /** Required fields no column maps to. */
  missing: ImportField[];
}

export type ImportIssueCode =
  | 'NAME_REQUIRED'
  | 'FIELD_REQUIRED'
  | 'FIELD_INVALID'
  | 'FIELD_TOO_LONG'
  | 'OPTION_NAME_MISSING'
  | 'OPTION_VALUE_MISSING'
  | 'DUPLICATE_VARIANT'
  | 'SKU_DUPLICATED_IN_FILE'
  | 'SKU_EXISTS'
  | 'SKU_ADJUSTED'
  | 'NAME_EXISTS'
  | 'DUPLICATE_NAME_IN_FILE';

export interface ImportIssue {
  /** 1-based line of the file, counting the header as line 1. */
  rowNumber: number;
  code: ImportIssueCode;
  field?: ImportField;
}

export interface ImportDraftVariant {
  rowNumber: number;
  sku: string;
  /** True when the file had no SKU and one was generated. */
  skuGenerated: boolean;
  /** Stock that is never counted (an unlimited variant). `stock` is 0 then and no stock row is written. */
  unlimitedStock: boolean;
  price: number;
  cost: number | null;
  barcode: string | null;
  stock: number;
  /** Same order as `ImportDraftProduct.optionNames`. */
  optionValues: string[];
  weight: number | null;
  width: number | null;
  height: number | null;
  depth: number | null;
}

export interface ImportDraftProduct {
  name: string;
  slug: string;
  description: string | null;
  brand: string | null;
  optionNames: string[];
  variants: ImportDraftVariant[];
}

export interface BuildImportOptions {
  /** SKUs the store already has (any case). Rows using one are skipped. */
  existingSkus?: Iterable<string>;
  /** Product slugs the store already has. New slugs get a numeric suffix to avoid them. */
  existingSlugs?: Iterable<string>;
  /** Product names the store already has (any case). They only produce a warning. */
  existingNames?: Iterable<string>;
  /** An empty stock cell (or "-") means unlimited stock, as in a Tienda Nube file. Otherwise it means 0. */
  emptyStockIsUnlimited?: boolean;
}

/** Where a file comes from, judged by its header. `generic` is the Lanzate template or any other CSV. */
export type ImportPlatform = 'generic' | 'tiendanube';

/** A column the importer does not import, found in the file with data in it. */
export interface ImportIgnoredColumn {
  header: string;
  reason: 'PROMOTIONAL_PRICE' | 'NOT_SUPPORTED';
}

export interface BuildImportResult {
  products: ImportDraftProduct[];
  /** Rows that were dropped. */
  errors: ImportIssue[];
  /** Rows that were kept but deserve a look. */
  warnings: ImportIssue[];
  totalRows: number;
  importableRows: number;
}

export type ProductImportParseResult =
  | { ok: false; reason: 'EMPTY_FILE' }
  | { ok: false; reason: 'TOO_MANY_ROWS'; rows: number }
  | {
      ok: false;
      reason: 'MISSING_COLUMNS';
      missing: ImportField[];
      headers: string[];
      fields: ImportColumnFields;
      dataRows: string[][];
    }
  | ({
      ok: true;
      delimiter: ImportDelimiter;
      headers: string[];
      fields: ImportColumnFields;
      platform: ImportPlatform;
      ignoredColumns: ImportIgnoredColumn[];
    } & BuildImportResult);

export interface ParseProductImportOptions extends BuildImportOptions {
  /** Column mapping chosen by the user; when omitted it is detected from the header. */
  fields?: ImportColumnFields;
}

/** Why a product of a chunk was not created. */
export type ImportProductFailureCode =
  | 'PLAN_LIMIT'
  | 'ATTRIBUTE_LIMIT'
  | 'SKU_EXISTS'
  | 'BRANCH_NOT_FOUND'
  | 'INVALID'
  | 'FAILED';

/** `index` is the position of the product inside the chunk that was sent. */
export type ImportProductOutcome =
  | { index: number; status: 'created'; productId: string }
  | { index: number; status: 'skipped' | 'failed'; code: ImportProductFailureCode };

export interface ImportProductsChunkInput {
  storeId: string;
  /** Branch that receives the opening stock of every product in the file. */
  stockBranchId: string;
  products: ImportDraftProduct[];
}

export interface ImportProductsChunkResult {
  outcomes: ImportProductOutcome[];
}

/** What the preview needs to know about the store before importing. */
export interface ProductImportContext {
  limit: number;
  current: number;
  /** How many more products the plan allows (never negative). */
  remaining: number;
  /** Whether the person may change product status (owner, or an employee with `can_update_products`). */
  canActivate: boolean;
  existingSkus: string[];
  existingSlugs: string[];
  existingNames: string[];
}

export interface FinishProductImportInput {
  storeId: string;
  created: number;
  skipped: number;
  failed: number;
}

/** Working shapes of `buildImportDrafts` while it groups rows into products. */
export interface ImportOptionCell {
  name: string;
  value: string;
}

export interface ImportGroupVariant extends Omit<ImportDraftVariant, 'optionValues'> {
  /** One slot per option column position; `undefined` where the product has no option there. */
  optionSlots: (string | undefined)[];
}

export interface ImportProductGroup {
  /** The file's own identifier of the product ("Identificador de URL"); every row with it is a variant of it. */
  urlId: string | null;
  name: string;
  description: string | null;
  brand: string | null;
  /** One slot per option column position; `undefined` until a row names it. */
  optionNames: (string | undefined)[];
  hasOptions: boolean;
  variants: ImportGroupVariant[];
}

/** Result of reading a typed number: `value: null` is an empty cell, `ok: false` is text that is not a number. */
export type ParsedImportNumber = { ok: true; value: number | null } | { ok: false };
