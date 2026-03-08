/**
 * Billing Validation Schemas
 *
 * This file defines Yup validation schemas for billing feature inputs.
 * Schemas validate server action inputs and provide type inference.
 *
 * Following the pattern from auth.schema.ts - define reusable field validators
 * that compose into use-case specific schemas.
 */

import { AccountType, InitiatorType, PaymentStatus } from '@prisma/client';
import * as yup from 'yup';

import { BILLING_VALIDATION_MESSAGES as V } from '@/features/billing/constants/messages';

/**
 * Valid payment status values for filtering
 */
const validPaymentStatuses = Object.values(PaymentStatus);

/**
 * Valid account type values for plan changes
 */
const validAccountTypes = Object.values(AccountType);

/**
 * Valid initiator type values for plan changes
 */
const validInitiatorTypes = Object.values(InitiatorType);

/**
 * Payment Filters Schema
 *
 * Validates input for getBillingHistoryAction:
 * - page: positive integer, defaults to 1
 * - pageSize: positive integer between 1-100, defaults to 10
 * - status: optional, must be valid PaymentStatus enum value
 * - dateFrom: optional date for range start
 * - dateTo: optional date for range end
 */
export const paymentFiltersSchema = yup.object({
  page: yup
    .number()
    .integer(V.PAGE_INTEGER)
    .positive(V.PAGE_POSITIVE)
    .default(1),
  pageSize: yup
    .number()
    .integer(V.PAGE_SIZE_INTEGER)
    .min(1, V.PAGE_SIZE_MIN)
    .max(100, V.PAGE_SIZE_MAX)
    .default(10),
  status: yup
    .mixed<PaymentStatus>()
    .oneOf(
      [...validPaymentStatuses, undefined],
      V.PAYMENT_STATUS_INVALID
    )
    .optional(),
  dateFrom: yup
    .date()
    .optional()
    .nullable()
    .transform((value, originalValue) => {
      // Handle string dates from URL params
      if (originalValue === '' || originalValue === null) return undefined;
      return value;
    }),
  dateTo: yup
    .date()
    .optional()
    .nullable()
    .transform((value, originalValue) => {
      // Handle string dates from URL params
      if (originalValue === '' || originalValue === null) return undefined;
      return value;
    })
    .test(
      'date-range',
      V.DATE_RANGE_INVALID,
      function (dateTo) {
        const { dateFrom } = this.parent;
        if (!dateFrom || !dateTo) return true;
        return dateTo >= dateFrom;
      }
    ),
});

/**
 * Subscription ID Schema
 *
 * Validates subscription ID input for actions
 */
export const subscriptionIdSchema = yup
  .string()
  .required(V.SUBSCRIPTION_ID_REQUIRED)
  .trim();

/**
 * Payment ID Schema
 *
 * Validates payment ID input for actions
 */
export const paymentIdSchema = yup
  .string()
  .required(V.PAYMENT_ID_REQUIRED)
  .trim();

/**
 * Plan Change Input Schema
 *
 * Validates input for logPlanChangeAction:
 * - subscriptionId: required string
 * - previousPlan: required AccountType enum value
 * - newPlan: required AccountType enum value
 * - initiatorType: required InitiatorType enum value
 * - initiatorId: optional string (null for SYSTEM initiator)
 */
export const planChangeInputSchema = yup.object({
  subscriptionId: yup
    .string()
    .required(V.SUBSCRIPTION_ID_REQUIRED)
    .trim(),
  previousPlan: yup
    .mixed<AccountType>()
    .oneOf(validAccountTypes, V.PREVIOUS_PLAN_INVALID)
    .required(V.PREVIOUS_PLAN_REQUIRED),
  newPlan: yup
    .mixed<AccountType>()
    .oneOf(validAccountTypes, V.NEW_PLAN_INVALID)
    .required(V.NEW_PLAN_REQUIRED),
  initiatorType: yup
    .mixed<InitiatorType>()
    .oneOf(validInitiatorTypes, V.INITIATOR_TYPE_INVALID)
    .required(V.INITIATOR_TYPE_REQUIRED),
  initiatorId: yup
    .string()
    .nullable()
    .default(null),
});

/**
 * Inferred TypeScript types from schemas
 *
 * These types are automatically generated from the Yup schemas
 * and ensure type safety when using these schemas in server actions
 */
export type PaymentFiltersInput = yup.InferType<typeof paymentFiltersSchema>;
export type PlanChangeInput = yup.InferType<typeof planChangeInputSchema>;
