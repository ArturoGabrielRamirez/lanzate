import * as yup from 'yup';

import { PRODUCT_IMPORT_ERROR_MESSAGES } from '@/features/product-import/constants/messages';
import { MAX_IMPORT_ROWS } from '@/features/product-import/constants/product-import.constants';

const E = PRODUCT_IMPORT_ERROR_MESSAGES.SUMMARY_INVALID;

/** Ids of the products of the last import that the browser remembers: at most one per row of a file. */
export const importedDraftIdsSchema = yup.array().of(yup.string().required(E)).max(MAX_IMPORT_ROWS, E).required(E);
