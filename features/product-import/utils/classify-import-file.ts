import {
  IMPORT_CSV_EXTENSIONS,
  IMPORT_EXCEL_EXTENSIONS,
  IMPORT_MAX_FILE_BYTES,
} from '@/features/product-import/constants/product-import-ui.constants';
import type { ImportFileProblem } from '@/features/product-import/types/product-import-ui.types';

/** Looks at a chosen file's name and size only. Returns why it cannot be read, or null when it can. */
export function classifyImportFile(file: { name: string; size: number }): ImportFileProblem | null {
  const name = file.name.toLowerCase();
  if (IMPORT_EXCEL_EXTENSIONS.some((extension) => name.endsWith(extension))) return 'EXCEL_NOT_SUPPORTED';
  if (!IMPORT_CSV_EXTENSIONS.some((extension) => name.endsWith(extension))) return 'NOT_A_CSV';
  if (file.size > IMPORT_MAX_FILE_BYTES) return 'TOO_BIG';
  return null;
}
