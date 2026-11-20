import { ValidationError } from 'yup';

import { isUniqueViolationOn } from '@/features/global/utils/unique-violation';
import type { ImportProductFailureCode } from '@/features/product-import/types/product-import.types';
import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';

const PLAN_LIMIT_MESSAGES: string[] = [
  PRODUCT_ERROR_MESSAGES.PRODUCT_LIMIT_FREE,
  PRODUCT_ERROR_MESSAGES.PRODUCT_LIMIT_PRO,
  PRODUCT_ERROR_MESSAGES.PRODUCT_LIMIT_EXCEEDED,
];

const ATTRIBUTE_LIMIT_MESSAGES: string[] = [
  PRODUCT_ERROR_MESSAGES.ATTRIBUTE_LIMIT_FREE,
  PRODUCT_ERROR_MESSAGES.ATTRIBUTE_LIMIT_PRO,
  PRODUCT_ERROR_MESSAGES.ATTRIBUTE_LIMIT_EXCEEDED,
];

/** Maps what product creation throws to the reason the import reports for that product. */
export function classifyImportError(error: unknown): ImportProductFailureCode {
  if (error instanceof ValidationError) return 'INVALID';
  if (isUniqueViolationOn(error, ['storeId', 'sku'])) return 'SKU_EXISTS';
  if (error instanceof Error) {
    if (PLAN_LIMIT_MESSAGES.includes(error.message)) return 'PLAN_LIMIT';
    if (ATTRIBUTE_LIMIT_MESSAGES.includes(error.message)) return 'ATTRIBUTE_LIMIT';
    if (error.message === PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND) return 'BRANCH_NOT_FOUND';
  }
  return 'FAILED';
}
