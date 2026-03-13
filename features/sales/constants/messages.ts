/**
 * Sales Messages Constants
 *
 * Translation keys for user-facing messages across the sales feature.
 * Values are next-intl keys — clients call t(result.message) to display.
 */

export const SALE_SUCCESS_MESSAGES = {
  STORES_LOADED: 'success.sale.storesLoaded',
  SALE_NUMBER_LOADED: 'success.sale.saleNumberLoaded',
} as const

export const SALE_ERROR_MESSAGES = {
  NOT_AUTHENTICATED: 'errors.sale.notAuthenticated',
  STORE_REQUIRED: 'errors.sale.storeRequired',
} as const
