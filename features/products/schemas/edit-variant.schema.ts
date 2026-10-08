/**
 * Edit Variant Schema
 *
 * Validation schema for the single-variant edit form.
 */

import * as yup from 'yup';

import { PRODUCT_VALIDATION_MESSAGES as V } from '@/features/products/constants/messages';
import {
  priceField,
  promotionalPriceField,
  skuField,
  urlField,
  dimensionField,
  weightUnitField,
  lengthUnitField,
  fileNameField,
  fileTypeField,
  fileSizeField,
  expirationDateField,
  downloadLimitField,
} from '@/features/products/schemas/productFields';

export const editVariantSchema = yup.object({
  sku: skuField.required(V.SKU_REQUIRED),
  price: priceField.required(V.PRICE_REQUIRED),
  promotionalPrice: promotionalPriceField.nullable().optional(),
  cost: priceField.nullable().optional(),
  barcode: yup.string().max(100).optional().default(''),

  // Physical
  weight: dimensionField,
  weightUnit: weightUnitField,
  width: dimensionField,
  widthUnit: lengthUnitField,
  height: dimensionField,
  heightUnit: lengthUnitField,
  depth: dimensionField,
  depthUnit: lengthUnitField,

  // Digital
  downloadUrl: urlField.nullable().optional(),
  fileName: fileNameField,
  fileType: fileTypeField,
  fileSize: fileSizeField,
  expirationDate: expirationDateField,
  downloadLimit: downloadLimitField,
});
