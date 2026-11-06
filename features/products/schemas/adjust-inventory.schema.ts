/**
 * Adjust Inventory Schema
 *
 * Validation of a stock adjustment: how many units go in or out of a branch (never zero), a
 * required reason (one of STOCK_ADJUSTMENT_REASONS) and an optional free-text note.
 */

import * as yup from 'yup';

import { PRODUCT_VALIDATION_MESSAGES as V } from '@/features/products/constants/messages';
import {
  INVENTORY_ADJUST_MAX_UNITS,
  STOCK_ADJUSTMENT_NOTE_MAX_LENGTH,
  STOCK_ADJUSTMENT_REASONS,
} from '@/features/products/constants/product-inventory-adjust.constants';

export const adjustInventorySchema = yup.object({
  variantId: yup.string().required(V.STOCK_ADJUST_INVALID),
  branchId: yup.string().required(V.STOCK_ADJUST_INVALID),
  delta: yup
    .number()
    .typeError(V.STOCK_ADJUST_INVALID)
    .integer(V.STOCK_ADJUST_INVALID)
    .required(V.STOCK_ADJUST_INVALID)
    .min(-INVENTORY_ADJUST_MAX_UNITS, V.STOCK_ADJUST_INVALID)
    .max(INVENTORY_ADJUST_MAX_UNITS, V.STOCK_ADJUST_INVALID)
    .test('not-zero', V.STOCK_ADJUST_INVALID, (value) => value !== 0),
  reason: yup.string().oneOf([...STOCK_ADJUSTMENT_REASONS], V.STOCK_ADJUST_REASON_REQUIRED).required(V.STOCK_ADJUST_REASON_REQUIRED),
  note: yup.string().trim().max(STOCK_ADJUSTMENT_NOTE_MAX_LENGTH, V.STOCK_ADJUST_NOTE_TOO_LONG).optional(),
});
