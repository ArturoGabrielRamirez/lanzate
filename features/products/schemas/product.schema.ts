/**
 * Product Validation Schemas
 *
 * This file composes complete validation schemas for all product
 * use cases by combining reusable field validators from productFields.ts.
 *
 * Each schema is tailored to its specific use case:
 * - productBasicInfoSchema: Basic product information and SEO fields
 * - productMediaSchema: Product images validation with ordering
 * - productVariantSchema: Variant pricing and attribute validation
 * - productConfigSchema: Digital products and inventory configuration
 * - productAttributeSchema: Product attribute creation
 * - inventoryUpdateSchema: Inventory update operations
 * - reviewSchema: Product review validation
 * - bundleSchema: Product bundle creation
 *
 * Types are automatically inferred from schemas using yup.InferType
 * to ensure type safety across the application.
 */

import * as yup from 'yup';

import { PRODUCT_DEFAULT_STATUS } from '@/features/products/constants';
import { PRODUCT_VALIDATION_MESSAGES as V } from '@/features/products/constants/messages';
import {
  STOCK_ADJUSTMENT_MAX_QUANTITY,
  STOCK_ADJUSTMENT_NOTE_MAX_LENGTH,
  STOCK_ADJUSTMENT_REASONS,
} from '@/features/products/constants/stock-adjustment.constants';
import {
  nameField,
  descriptionField,
  slugField,
  brandField,
  seoTitleField,
  seoDescriptionField,
  urlField,
  priceField,
  skuField,
  productStatusField,
  quantityField,
  lowStockThresholdField,
  ratingField,
  reviewTitleField,
  reviewBodyField,
  attributeTypeField,
  dimensionField,
  weightUnitField,
  lengthUnitField,
  fileNameField,
  fileTypeField,
  fileSizeField,
  expirationDateField,
  downloadLimitField,
} from '@/features/products/schemas/productFields';

/**
 * Product Basic Info Schema
 */
export const productBasicInfoSchema = yup.object({
  name: nameField.required(V.NAME_REQUIRED),
  description: descriptionField.optional(),
  slug: slugField.required(V.SLUG_REQUIRED),
  brand: brandField.optional(),
  status: productStatusField.default(PRODUCT_DEFAULT_STATUS),
  isDigital: yup.boolean().default(false),
  isFeatured: yup.boolean().default(false),
  isNew: yup.boolean().default(false),
  allowPromotions: yup.boolean().default(true),
  trackInventory: yup.boolean().default(true),
  tracksExpiry: yup.boolean().optional(),
  expiryAlertDaysOverride: yup.number().integer().min(1).nullable().optional(),
  seoTitle: seoTitleField.optional(),
  seoDescription: seoDescriptionField.optional(),
  urlSlug: urlField.optional(),
  ogImageUrl: urlField.optional(),
});

/**
 * Product Media Schema
 */
export const productMediaSchema = yup.object({
  images: yup.array().of(
    yup.object({
      id: yup.string().optional(),
      url: urlField.required(V.IMAGE_URL_REQUIRED),
      altText: yup.string().max(200, V.IMAGE_ALT_MAX_LENGTH).optional(),
      position: yup.number().integer().min(0).default(0),
      isPrimary: yup.boolean().default(false),
    })
  ).min(1, V.IMAGE_MIN_REQUIRED)
    .test('unique-primary', 'products.errors.singlePrimaryImage', function (images) {
      const primaryImages = images?.filter(img => img.isPrimary) || [];
      return primaryImages.length <= 1;
    }),
});

/**
 * Product Variant Schema
 *
 * Physical (weight/dimensions) and digital (download file) fields are all
 * optional/nullable — they're null for variants of a multi-variant product
 * (set later on the variant detail page) and populated for the single
 * implicit variant of a simple product (from the create wizard's type-specific step).
 */
export const productVariantSchema = yup.object({
  sku: skuField.required(V.SKU_REQUIRED),
  price: priceField.required(V.PRICE_REQUIRED),
  cost: priceField.optional(),
  barcode: yup.string().max(100).optional(),
  attributeValueIds: yup.array()
    .of(yup.string().required(V.ATTRIBUTE_VALUE_REQUIRED))
    .min(1, V.VARIANT_ATTRIBUTE_REQUIRED),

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

  // First lote of a product that tracks expiry (A9) — create only
  initialBatch: yup
    .object({
      branchId: yup.string().required(V.INITIAL_BATCH_INVALID),
      quantity: yup
        .number()
        .typeError(V.INITIAL_BATCH_INVALID)
        .required(V.INITIAL_BATCH_INVALID)
        .integer(V.INITIAL_BATCH_INVALID)
        .min(1, V.INITIAL_BATCH_INVALID),
      expiryDate: yup.date().typeError(V.INITIAL_BATCH_INVALID).required(V.INITIAL_BATCH_INVALID),
      batchCode: yup.string().trim().nullable().optional(),
    })
    .default(undefined)
    .optional(),
});

/**
 * Simple Variant Schema (product without attribute variants)
 */
export const simpleVariantSchema = yup.object({
  // Edit only: the variant's real id, so a changed SKU updates the same row
  // instead of being read as a new variant (sales-full-audit-2026-10-28.md, C5)
  id: yup.string().optional(),
  price: priceField.nullable().required(V.PRICE_REQUIRED),
  stock: quantityField.nullable().optional(),
  // Edit only, display-only: stock summed across active branches (null = no
  // stock rows yet). Never sent on save — stock changes go through "Ajustar stock".
  totalStock: yup.number().nullable().optional(),
  sku: yup.string().optional(),
  barcode: yup.string().optional(),
});

/**
 * Product Config Schema
 */
export const productConfigSchema = yup.object({
  isDigital: yup.boolean().default(false),
  trackInventory: yup.boolean().default(true),
  digitalProduct: yup.object().when('isDigital', {
    is: true,
    then: (schema) => schema.shape({
      downloadUrl: urlField.required(V.DOWNLOAD_URL_REQUIRED),
      fileName: yup.string().min(1).max(255).required(),
      fileType: yup.string().matches(/^[a-z0-9\/]+$/, V.FILE_TYPE_INVALID).required(),
      fileSize: yup.number().positive().required(V.FILE_SIZE_REQUIRED),
      expirationDate: yup.date().nullable().optional(),
      downloadLimit: yup.number().integer().min(1).optional(),
    }).required(V.DIGITAL_FIELDS_REQUIRED),
    otherwise: (schema) => schema.optional().strip(),
  }),
});

/**
 * Product Attribute Schema
 */
export const productAttributeSchema = yup.object({
  name: nameField.required(V.ATTRIBUTE_NAME_REQUIRED),
  type: attributeTypeField.required(V.ATTRIBUTE_TYPE_REQUIRED),
  values: yup.array()
    .of(yup.string().trim().min(1, V.ATTRIBUTE_VALUE_EMPTY))
    .min(1, V.ATTRIBUTE_VALUE_MIN),
});

/**
 * Inventory Update Schema
 */
export const inventoryUpdateSchema = yup.object({
  variantId: yup.string().required(V.VARIANT_ATTRIBUTE_REQUIRED),
  branchId: yup.string().required(V.ATTRIBUTE_VALUE_REQUIRED),
  quantity: quantityField.required(V.QUANTITY_MIN),
  lowStockThreshold: lowStockThresholdField.optional(),
  // Baseline read by the caller before editing; lets updateInventoryData
  // detect a concurrent write on the same variant+branch instead of
  // silently overwriting it (docs/inventory-stock-write.md hallazgo 8).
  expectedUpdatedAt: yup.date().optional(),
});

/**
 * Inventory Transfer Schema
 */
export const inventoryTransferSchema = yup.object({
  sourceBranchId: yup.string().required(V.SOURCE_BRANCH_REQUIRED),
  destinationBranchId: yup
    .string()
    .required(V.DESTINATION_BRANCH_REQUIRED)
    .test(
      'different-branch',
      V.BRANCHES_MUST_DIFFER,
      function (value) {
        return value !== this.parent.sourceBranchId;
      }
    ),
  quantity: quantityField
    .required(V.QUANTITY_REQUIRED)
    .min(1, V.QUANTITY_MIN),
});

/**
 * Adjust Variant Stock Schema — "Ajustar stock" (one row per branch that changed)
 */
export const adjustVariantStockSchema = yup.object({
  variantId: yup.string().required(),
  adjustments: yup
    .array(
      yup.object({
        branchId: yup.string().required(),
        expectedQuantity: quantityField.nullable().defined(),
        newQuantity: quantityField.required(V.QUANTITY_REQUIRED).max(STOCK_ADJUSTMENT_MAX_QUANTITY),
      })
    )
    .min(1)
    .required(),
  reason: yup.string().oneOf([...STOCK_ADJUSTMENT_REASONS]).required(),
  note: yup.string().trim().max(STOCK_ADJUSTMENT_NOTE_MAX_LENGTH).nullable().optional(),
});

/**
 * Review Schema
 */
export const reviewSchema = yup.object({
  productId: yup.string().required(V.SLUG_REQUIRED),
  orderItemId: yup.string().required(V.SLUG_REQUIRED),
  rating: ratingField.required(V.RATING_REQUIRED),
  title: reviewTitleField.required(V.REVIEW_TITLE_REQUIRED),
  body: reviewBodyField.optional(),
});

/**
 * Bundle Item Schema
 */
const bundleItemSchema = yup.object({
  productId: yup.string().required(V.BUNDLE_PRODUCT_ID_REQUIRED),
  variantId: yup.string().optional(),
  quantity: yup.number().integer().min(1).default(1),
});

/**
 * Bundle Schema
 */
export const bundleSchema = yup.object({
  storeId: yup.string().required(V.BUNDLE_STORE_ID_REQUIRED),
  name: nameField.required(V.BUNDLE_NAME_REQUIRED),
  description: descriptionField.optional(),
  price: priceField.required(V.BUNDLE_PRICE_REQUIRED),
  isActive: yup.boolean().default(true),
  items: yup.array().of(bundleItemSchema).min(2, V.BUNDLE_MIN_ITEMS).required(V.BUNDLE_NAME_REQUIRED),
});

/**
 * Delete Bundle Schema
 */
export const deleteBundleSchema = yup.object({
  id: yup.string().required(V.BUNDLE_NAME_REQUIRED),
});

/**
 * Update Bundle Schema
 */
export const updateBundleSchema = yup.object({
  id: yup.string().required(V.BUNDLE_NAME_REQUIRED),
  name: yup.string().required(V.BUNDLE_NAME_REQUIRED),
  description: yup.string().optional(),
  price: yup.number().positive(V.PRICE_POSITIVE).required(V.BUNDLE_PRICE_REQUIRED),
  isActive: yup.boolean().required(),
  items: yup
    .array()
    .of(
      yup.object({
        productId: yup.string().required(V.BUNDLE_PRODUCT_ID_REQUIRED),
        variantId: yup.string().optional(),
        quantity: yup
          .number()
          .integer()
          .positive(V.PRICE_POSITIVE)
          .required(V.QUANTITY_MIN),
      })
    )
    .min(2, V.BUNDLE_MIN_ITEMS)
    .required(V.BUNDLE_NAME_REQUIRED),
});

/**
 * Get Download URL Schema
 */
export const getDownloadUrlSchema = yup.object({
  productId: yup.string().required(V.NAME_REQUIRED),
  orderItemId: yup.string().required(V.NAME_REQUIRED),
});

/**
 * Inferred TypeScript types from schemas
 */
export type ProductBasicInfoInput = yup.InferType<typeof productBasicInfoSchema>;
export type ProductMediaInput = yup.InferType<typeof productMediaSchema>;
export type ProductVariantInput = yup.InferType<typeof productVariantSchema>;
export type ProductConfigInput = yup.InferType<typeof productConfigSchema>;
export type ProductAttributeInput = yup.InferType<typeof productAttributeSchema>;
export type InventoryUpdateInput = yup.InferType<typeof inventoryUpdateSchema>;
export type InventoryTransferInput = yup.InferType<typeof inventoryTransferSchema>;
export type ReviewInput = yup.InferType<typeof reviewSchema>;
export type BundleItemInput = yup.InferType<typeof bundleItemSchema>;
export type BundleInput = yup.InferType<typeof bundleSchema>;
