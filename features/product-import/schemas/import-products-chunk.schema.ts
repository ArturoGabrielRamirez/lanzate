import * as yup from 'yup';

import { PRODUCT_IMPORT_ERROR_MESSAGES } from '@/features/product-import/constants/messages';
import {
  IMPORT_CHUNK_MAX_PRODUCTS,
  IMPORT_MAX_BARCODE_LENGTH,
  IMPORT_MAX_BRAND_LENGTH,
  IMPORT_MAX_DESCRIPTION_LENGTH,
  IMPORT_MAX_NAME_LENGTH,
  IMPORT_MAX_OPTION_LENGTH,
  IMPORT_MAX_SKU_LENGTH,
  IMPORT_MAX_SLUG_LENGTH,
  IMPORT_MAX_VARIANTS_PER_PRODUCT,
  IMPORT_OPTION_INDEXES,
} from '@/features/product-import/constants/product-import.constants';

const E = PRODUCT_IMPORT_ERROR_MESSAGES.CHUNK_INVALID;

const optionalNumber = yup.number().nullable().defined(E);

const variantSchema = yup.object({
  rowNumber: yup.number().integer().required(E),
  sku: yup.string().required(E).max(IMPORT_MAX_SKU_LENGTH, E),
  skuGenerated: yup.boolean().required(E),
  unlimitedStock: yup.boolean().required(E),
  price: yup.number().required(E),
  cost: optionalNumber,
  barcode: yup.string().nullable().max(IMPORT_MAX_BARCODE_LENGTH, E).defined(E),
  stock: yup.number().integer(E).min(0, E).required(E),
  optionValues: yup.array().of(yup.string().required(E).max(IMPORT_MAX_OPTION_LENGTH, E)).required(E),
  weight: optionalNumber,
  width: optionalNumber,
  height: optionalNumber,
  depth: optionalNumber,
});

const productSchema = yup.object({
  name: yup.string().required(E).max(IMPORT_MAX_NAME_LENGTH, E),
  slug: yup.string().required(E).max(IMPORT_MAX_SLUG_LENGTH, E),
  description: yup.string().nullable().max(IMPORT_MAX_DESCRIPTION_LENGTH, E).defined(E),
  brand: yup.string().nullable().max(IMPORT_MAX_BRAND_LENGTH, E).defined(E),
  optionNames: yup
    .array()
    .of(yup.string().required(E).max(IMPORT_MAX_OPTION_LENGTH, E))
    .max(IMPORT_OPTION_INDEXES.length, E)
    .required(E),
  variants: yup.array().of(variantSchema.required(E)).min(1, E).max(IMPORT_MAX_VARIANTS_PER_PRODUCT, E).required(E),
}).test('option-values-match-names', E, (product) =>
  (product.variants ?? []).every((variant) => variant.optionValues.length === product.optionNames.length)
);

/**
 * Shape of one chunk the client sends. Only the structure is checked here: the values go through the same
 * product and variant schemas as the product form once each product is turned into a create input.
 */
export const importProductsChunkSchema = yup.object({
  storeId: yup.string().required(E),
  stockBranchId: yup.string().required(E),
  products: yup.array().of(productSchema.required(E)).min(1, E).max(IMPORT_CHUNK_MAX_PRODUCTS, E).required(E),
});
