/**
 * Order Creation Validation Schemas
 *
 * Yup schemas for POS order creation validation.
 * Follows patterns from features/products/schemas/product.schema.ts
 */

import * as yup from 'yup';

import { ORDER_VALIDATION_MESSAGES, POS_MAX_LINE_QUANTITY, POS_MAX_ORDER_LINES } from '@/features/sales/constants';
import type { PosCheckoutMode, PosFulfillmentType } from '@/features/sales/types/order-creation.types';

const CHECKOUT_MODES: PosCheckoutMode[] = ['PAID', 'UNPAID', 'RESERVED', 'PREORDER']
const FULFILLMENT_TYPES: PosFulfillmentType[] = ['PICKUP', 'DELIVERY']
const PAYMENT_METHODS = ['CASH', 'CARD', 'TRANSFER', 'OTHER', 'ACCOUNT', 'MERCADOPAGO'] as const
// What Date.prototype.toISOString() produces (the offline queue's marker)
const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/
// Same UUIDs yup's .uuid() accepts (versions 1-5, RFC variant)
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
// The old POS fallback over HTTP: `${Date.now()}-${Math.random().toString(16).slice(2)}`
const LEGACY_CLIENT_REFERENCE_PATTERN = /^\d{13}-[0-9a-f]+$/

export const posOrderItemSchema = yup.object({
  // Every line sells a catalog variant (point 12: no "precio libre" lines)
  variantId: yup
    .string()
    .required(ORDER_VALIDATION_MESSAGES.VARIANT_ID_INVALID)
    .matches(/^[a-zA-Z0-9_-]+$/, ORDER_VALIDATION_MESSAGES.VARIANT_ID_INVALID),

  productId: yup
    .string()
    .required(ORDER_VALIDATION_MESSAGES.PRODUCT_ID_REQUIRED)
    .matches(/^[a-zA-Z0-9_-]+$/, ORDER_VALIDATION_MESSAGES.PRODUCT_ID_INVALID),

  quantity: yup
    .number()
    .required(ORDER_VALIDATION_MESSAGES.QUANTITY_REQUIRED)
    .integer(ORDER_VALIDATION_MESSAGES.QUANTITY_INTEGER)
    .min(1, ORDER_VALIDATION_MESSAGES.QUANTITY_MIN)
    .max(POS_MAX_LINE_QUANTITY, ORDER_VALIDATION_MESSAGES.QUANTITY_MAX),

  price: yup
    .number()
    .required(ORDER_VALIDATION_MESSAGES.PRICE_REQUIRED)
    .min(0, ORDER_VALIDATION_MESSAGES.PRICE_MIN)
    .max(999999.99, ORDER_VALIDATION_MESSAGES.PRICE_MAX),

  fulfillmentGroup: yup.string().optional(),

  // What the cashier saw — compared against the server price, never charged.
  expectedUnitPrice: yup.number().min(0).optional(),
  expectedSaleEventIds: yup.array().of(yup.string().required()).optional(),
  // Legacy single-campaign form — offline sales queued before D1
  expectedSaleEventId: yup.string().nullable().optional(),
});

export const posDeliveryAddressSchema = yup.object({
  street: yup.string().required(),
  city: yup.string().required(),
  state: yup.string().optional(),
  zipCode: yup.string().optional(),
  country: yup.string().required(),
  notes: yup.string().optional(),
});

export const posOrderSchema = yup.object({
  storeId: yup
    .string()
    .required(ORDER_VALIDATION_MESSAGES.STORE_ID_REQUIRED),

  branchId: yup
    .string()
    .required(ORDER_VALIDATION_MESSAGES.BRANCH_ID_REQUIRED),

  items: yup
    .array()
    .of(posOrderItemSchema)
    .required(ORDER_VALIDATION_MESSAGES.ITEMS_REQUIRED)
    .min(1, ORDER_VALIDATION_MESSAGES.ITEMS_MIN)
    .max(POS_MAX_ORDER_LINES, ORDER_VALIDATION_MESSAGES.ITEMS_MAX),

  // Offline idempotency
  // A UUID. Until 2026-11-05 a POS opened over HTTP fell back to
  // `Date.now()-hex` (crypto.randomUUID needs HTTPS); those sales were rejected
  // and stayed stuck in the offline queue, so that exact format is still
  // accepted for them to upload. New sales always get a UUID (randomUuid).
  clientReferenceId: yup
    .string()
    .test('client-reference-id', ORDER_VALIDATION_MESSAGES.CLIENT_REFERENCE_ID_INVALID, (value) =>
      value === undefined || UUID_PATTERN.test(value) || LEGACY_CLIENT_REFERENCE_PATTERN.test(value)
    )
    .optional(),

  posDeviceId: yup.string().optional(),

  // Customer info
  storeCustomerId: yup.string().optional(),
  customerName: yup.string().max(255).optional(),
  customerEmail: yup.string().email().optional(),
  customerPhone: yup.string().max(50).optional(),

  // Checkout intent
  checkoutMode: yup
    .mixed<PosCheckoutMode>()
    .oneOf(CHECKOUT_MODES, ORDER_VALIDATION_MESSAGES.CHECKOUT_MODE_INVALID)
    .optional(),

  payments: yup
    .array()
    .of(
      yup.object({
        method: yup
          .mixed<typeof PAYMENT_METHODS[number]>()
          .oneOf(PAYMENT_METHODS, ORDER_VALIDATION_MESSAGES.PAYMENT_METHOD_INVALID)
          .required(),
        // A custom "Otro" method: its key, and the name the POS showed
        // (sales-bajo-custom-method-surcharge.md). Only with OTHER.
        customKey: yup
          .string()
          .trim()
          .max(64)
          .optional()
          .test('custom-key-other-only', ORDER_VALIDATION_MESSAGES.PAYMENT_METHOD_INVALID, function (value) {
            return !value || this.parent.method === 'OTHER'
          }),
        customLabel: yup.string().trim().max(50).optional(),
        amount: yup
          .number()
          .min(0.01, ORDER_VALIDATION_MESSAGES.PAYMENT_AMOUNT_MIN)
          .required(),
        mpPaymentId: yup.string().optional(),
        mpPreferenceId: yup.string().optional(),
      })
    )
    .optional(),

  // Fulfillment
  fulfillmentType: yup
    .mixed<PosFulfillmentType>()
    .oneOf(FULFILLMENT_TYPES, ORDER_VALIDATION_MESSAGES.FULFILLMENT_TYPE_INVALID)
    .optional(),

  deliveryAddress: yup
    .object()
    .default(undefined)
    .when('fulfillmentType', {
      is: 'DELIVERY',
      then: (schema) =>
        schema
          .concat(posDeliveryAddressSchema)
          .required(ORDER_VALIDATION_MESSAGES.DELIVERY_ADDRESS_REQUIRED),
      otherwise: (schema) => schema.optional(),
    }),

  scheduledFor: yup.string().nullable().optional(),

  pickupBranchId: yup.string().optional(),

  useMixedFulfillment: yup.boolean().optional(),

  notes: yup.string().max(1000).optional(),

  // Total the cashier saw — compared against the server total, never charged.
  expectedTotal: yup.number().min(0).optional(),

  // Set by the offline queue when replaying a sale charged without connection.
  // A valid ISO date, and only with the queue's clientReferenceId (M7): the
  // queue always sends both, so anything else was built by hand.
  offlineQueuedAt: yup
    .string()
    .optional()
    .test('iso-date', ORDER_VALIDATION_MESSAGES.OFFLINE_QUEUED_AT_INVALID, (value) => {
      if (value === undefined) return true
      return ISO_DATE_TIME.test(value) && !Number.isNaN(new Date(value).getTime())
    })
    .test('with-client-reference', ORDER_VALIDATION_MESSAGES.OFFLINE_CLIENT_REFERENCE_REQUIRED, function (value) {
      return value === undefined || !!this.parent.clientReferenceId
    }),

  // Variants whose expired units the cashier agreed to sell (point 11).
  confirmExpiredVariantIds: yup.array().of(yup.string().required()).optional(),

  // Surcharges the screen added — compared, never charged (point 14).
  expectedSurchargeTotal: yup.number().min(0).optional(),

  // The shift the screen thinks is open (cash registers §4.9): compared, never trusted.
  cashShiftId: yup.string().nullable().optional(),

  // A shift opened offline, by its client reference (cash registers stage 19): read only on a replay.
  cashShiftClientReferenceId: yup.string().max(64).nullable().optional(),
});

