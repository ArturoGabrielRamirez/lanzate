/**
 * Billing Messages Constants
 *
 * This file contains all user-facing message keys used across
 * the billing feature. Values are next-intl translation keys
 * so the client can call t(result.message) to display the translated string.
 */

/**
 * Success Message Keys
 *
 * Translation keys for successful billing operations.
 */
export const BILLING_SUCCESS_MESSAGES = {
  CHECKOUT_CREATED: 'billing.success.checkoutCreated',
  INVOICE_GENERATED: 'billing.success.invoiceGenerated',
  BILLING_HISTORY_FETCHED: 'billing.success.billingHistoryFetched',
  SUBSCRIPTION_STATUS_FETCHED: 'billing.success.subscriptionStatusFetched',
  PLAN_CHANGE_LOGGED: 'billing.success.planChangeLogged',
} as const;

/**
 * Error Message Keys
 *
 * Translation keys for failed billing operations.
 */
export const BILLING_ERROR_MESSAGES = {
  PLAN_INVALID: 'billing.errors.planInvalid',
  NOT_AUTHENTICATED: 'billing.errors.notAuthenticated',
  PAYMENT_NOT_FOUND: 'billing.errors.paymentNotFound',
  INVOICE_NOT_FOUND: 'billing.errors.invoiceNotFound',
  SUBSCRIPTION_NOT_FOUND: 'billing.errors.subscriptionNotFound',
  GENERIC_ERROR: 'billing.errors.genericError',
  MP_ACCESS_TOKEN_REQUIRED: 'billing.errors.mpAccessTokenRequired',
} as const;

/**
 * Validation Message Keys
 *
 * Translation keys for billing schema validation errors.
 */
export const BILLING_VALIDATION_MESSAGES = {
  PAGE_INTEGER: 'billing.validation.pageInteger',
  PAGE_POSITIVE: 'billing.validation.pagePositive',
  PAGE_SIZE_INTEGER: 'billing.validation.pageSizeInteger',
  PAGE_SIZE_MIN: 'billing.validation.pageSizeMin',
  PAGE_SIZE_MAX: 'billing.validation.pageSizeMax',
  PAYMENT_STATUS_INVALID: 'billing.validation.paymentStatusInvalid',
  DATE_RANGE_INVALID: 'billing.validation.dateRangeInvalid',
  SUBSCRIPTION_ID_REQUIRED: 'billing.validation.subscriptionIdRequired',
  PAYMENT_ID_REQUIRED: 'billing.validation.paymentIdRequired',
  PREVIOUS_PLAN_INVALID: 'billing.validation.previousPlanInvalid',
  PREVIOUS_PLAN_REQUIRED: 'billing.validation.previousPlanRequired',
  NEW_PLAN_INVALID: 'billing.validation.newPlanInvalid',
  NEW_PLAN_REQUIRED: 'billing.validation.newPlanRequired',
  INITIATOR_TYPE_INVALID: 'billing.validation.initiatorTypeInvalid',
  INITIATOR_TYPE_REQUIRED: 'billing.validation.initiatorTypeRequired',
} as const;

/**
 * Checkout UI Message Keys
 *
 * Translation keys for checkout toast notifications.
 */
export const BILLING_CHECKOUT_UI_MESSAGES = {
  LOADING: 'billing.checkout.loading',
  SUCCESS: 'billing.checkout.success',
  CHECKOUT_ERROR: 'billing.checkout.error',
  CONNECTION_ERROR: 'billing.checkout.connectionError',
  BUTTON_LOADING: 'billing.checkout.buttonLoading',
} as const;

/** Sonner toast ID used to update the checkout loading/success/error toast. */
export const BILLING_CHECKOUT_TOAST_ID = 'checkout';
