import * as yup from 'yup';

import { PRODUCT_IMPORT_ERROR_MESSAGES } from '@/features/product-import/constants/messages';
import { MAX_IMPORT_ROWS } from '@/features/product-import/constants/product-import.constants';

const E = PRODUCT_IMPORT_ERROR_MESSAGES.SUMMARY_INVALID;

const count = yup.number().integer(E).min(0, E).max(MAX_IMPORT_ROWS, E).required(E);

/** Totals of a finished import, as the client counted them from the chunk results. */
export const finishProductImportSchema = yup.object({
  storeId: yup.string().required(E),
  created: count,
  skipped: count,
  failed: count,
});
