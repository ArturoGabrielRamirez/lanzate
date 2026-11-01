/**
 * Update Variant Price Schema
 *
 * Validation of the price changed from the variants table, with the same rule as the variant form.
 */

import * as yup from 'yup';

import { PRODUCT_VALIDATION_MESSAGES as V } from '@/features/products/constants/messages';
import { priceField } from '@/features/products/schemas/productFields';

export const updateVariantPriceSchema = yup.object({
  price: priceField.required(V.PRICE_REQUIRED),
});
