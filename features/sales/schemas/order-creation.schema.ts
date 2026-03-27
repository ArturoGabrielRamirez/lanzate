/**
 * Order Creation Validation Schemas
 *
 * Yup schemas for POS order creation validation.
 * Follows patterns from features/products/schemas/product.schema.ts
 */

import * as yup from 'yup';

import { ORDER_VALIDATION_MESSAGES } from '@/features/sales/constants';

/**
 * Order Item Schema
 *
 * Validates individual order item structure.
 */
export const posOrderItemSchema = yup.object({
  variantId: yup
    .string()
    .nullable()
    .matches(/^[a-zA-Z0-9_-]+$/, ORDER_VALIDATION_MESSAGES.VARIANT_ID_INVALID),

  productId: yup
    .string()
    .required(ORDER_VALIDATION_MESSAGES.PRODUCT_ID_REQUIRED)
    .matches(/^[a-zA-Z0-9_-]+$/, ORDER_VALIDATION_MESSAGES.PRODUCT_ID_INVALID),

  quantity: yup
    .number()
    .required(ORDER_VALIDATION_MESSAGES.QUANTITY_REQUIRED)
    .integer(ORDER_VALIDATION_MESSAGES.QUANTITY_INTEGER)
    .min(1, ORDER_VALIDATION_MESSAGES.QUANTITY_MIN),

  price: yup
    .number()
    .required(ORDER_VALIDATION_MESSAGES.PRICE_REQUIRED)
    .min(0, ORDER_VALIDATION_MESSAGES.PRICE_MIN)
    .max(999999.99, ORDER_VALIDATION_MESSAGES.PRICE_MAX),
});

/**
 * Order Input Schema
 *
 * Validates complete POS order before submission.
 * Used in create-order.action.ts
 */
export const posOrderSchema = yup.object({
  storeId: yup
    .string()
    .required(ORDER_VALIDATION_MESSAGES.STORE_ID_REQUIRED),

  items: yup
    .array()
    .of(posOrderItemSchema)
    .required(ORDER_VALIDATION_MESSAGES.ITEMS_REQUIRED)
    .min(1, ORDER_VALIDATION_MESSAGES.ITEMS_MIN),
});

/**
 * Inferred Types
 *
 * TypeScript types derived from schemas.
 * These should match the manually defined types in order-creation.types.ts
 */
export type PosOrderItemSchemaType = yup.InferType<typeof posOrderItemSchema>;
export type PosOrderSchemaType = yup.InferType<typeof posOrderSchema>;
