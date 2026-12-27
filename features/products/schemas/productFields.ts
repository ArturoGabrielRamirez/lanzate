/**
 * Reusable Product Field Validators
 *
 * This file contains base validation rules for individual fields
 * used across multiple product schemas. By extracting these
 * as reusable validators, we follow DRY principles and ensure
 * consistent validation rules across all product operations.
 *
 * These fields are composed into complete schemas in product.schema.ts
 */

import { AttributeType, ProductStatus } from '@prisma/client';
import * as yup from 'yup';

import { PRODUCT_VALIDATION_MESSAGES as V } from '@/features/products/constants/messages';
import { MAX_PRODUCT_PRICE } from '@/features/products/constants/product-price.constants';

/**
 * Text fields
 */

export const nameField = yup
  .string()
  .min(1, V.NAME_REQUIRED)
  .max(200, V.NAME_MAX_LENGTH)
  .trim();

export const descriptionField = yup
  .string()
  .max(2000, V.DESCRIPTION_MAX_LENGTH)
  .trim();

export const slugField = yup
  .string()
  .matches(/^[a-z0-9-]+$/, V.SLUG_FORMAT)
  .min(1, V.SLUG_REQUIRED)
  .max(100, V.SLUG_MAX_LENGTH)
  .lowercase()
  .trim();

export const brandField = yup
  .string()
  .max(100, V.BRAND_MAX_LENGTH)
  .trim();

/**
 * SEO fields
 */

export const seoTitleField = yup
  .string()
  .max(60, V.SEO_TITLE_MAX_LENGTH)
  .trim();

export const seoDescriptionField = yup
  .string()
  .max(160, V.SEO_DESCRIPTION_MAX_LENGTH)
  .trim();

/**
 * URL fields
 */

export const urlField = yup
  .string()
  .url(V.URL_INVALID);

/**
 * Price fields
 */

export const priceField = yup
  .number()
  .typeError(V.PRICE_TYPE_ERROR)
  .positive(V.PRICE_POSITIVE)
  .max(MAX_PRODUCT_PRICE, V.PRICE_MAX);

/**
 * Variant fields
 */

export const skuField = yup
  .string()
  .uppercase()
  .trim()
  .matches(/^[A-Z0-9-]+$/, V.SKU_FORMAT)
  .min(1, V.SKU_REQUIRED)
  .max(50, V.SKU_MAX_LENGTH);

/**
 * Per-variant physical dimension fields
 */

export const dimensionField = yup
  .number()
  .typeError(V.DIMENSION_POSITIVE)
  .positive(V.DIMENSION_POSITIVE)
  .nullable()
  .optional();

export const weightUnitField = yup
  .mixed<'kg' | 'lb' | 'g' | 'oz'>()
  .oneOf(['kg', 'lb', 'g', 'oz'], V.WEIGHT_UNIT_INVALID)
  .nullable()
  .optional();

export const lengthUnitField = yup
  .mixed<'cm' | 'in' | 'm'>()
  .oneOf(['cm', 'in', 'm'], V.LENGTH_UNIT_INVALID)
  .nullable()
  .optional();

/**
 * Per-variant digital file fields
 */

/**
 * What a digital file's "type" may hold: a short name the seller types ("PDF", "zip") or a MIME type
 * ("application/x-zip-compressed", "image/svg+xml"). Letters in any case, digits and `. + - _`.
 */
export const FILE_TYPE_PATTERN = /^[a-z0-9][a-z0-9._+-]*(\/[a-z0-9][a-z0-9._+-]*)?$/i;

export const fileNameField = yup.string().max(255).nullable().optional();

export const fileTypeField = yup
  .string()
  .matches(FILE_TYPE_PATTERN, V.FILE_TYPE_INVALID)
  .nullable()
  .optional();

export const fileSizeField = yup
  .number()
  .typeError(V.DIMENSION_POSITIVE)
  .positive(V.DIMENSION_POSITIVE)
  .nullable()
  .optional();


export const downloadLimitField = yup
  .number()
  .integer()
  .min(1)
  .nullable()
  .optional();

/**
 * Quantity and inventory fields
 */

export const quantityField = yup
  .number()
  .typeError(V.QUANTITY_TYPE_ERROR)
  .integer(V.QUANTITY_INTEGER)
  .min(0, V.QUANTITY_MIN);

export const lowStockThresholdField = yup
  .number()
  .typeError(V.THRESHOLD_TYPE_ERROR)
  .integer(V.THRESHOLD_INTEGER)
  .min(0, V.THRESHOLD_MIN)
  .default(10);

/**
 * Review fields
 */

export const ratingField = yup
  .number()
  .typeError(V.RATING_TYPE_ERROR)
  .integer(V.RATING_INTEGER)
  .min(1, V.RATING_MIN)
  .max(5, V.RATING_MAX);

export const reviewTitleField = yup
  .string()
  .min(1, V.REVIEW_TITLE_REQUIRED)
  .max(100, V.REVIEW_TITLE_MAX_LENGTH)
  .trim();

export const reviewBodyField = yup
  .string()
  .max(2000, V.REVIEW_BODY_MAX_LENGTH)
  .trim();

/**
 * Attribute fields
 */

export const attributeTypeField = yup
  .mixed<AttributeType>()
  .oneOf(Object.values(AttributeType), V.ATTRIBUTE_TYPE_INVALID);

/**
 * Enum fields
 */

export const productStatusField = yup
  .mixed<ProductStatus>()
  .oneOf(Object.values(ProductStatus), V.STATUS_INVALID);
