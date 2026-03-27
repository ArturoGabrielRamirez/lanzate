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

export const ORDER_VALIDATION_MESSAGES = {
  STORE_ID_REQUIRED: 'errors.order.storeIdRequired',
  ITEMS_REQUIRED: 'errors.order.itemsRequired',
  ITEMS_MIN: 'errors.order.itemsMin',
  VARIANT_ID_INVALID: 'errors.order.variantIdInvalid',
  PRODUCT_ID_REQUIRED: 'errors.order.productIdRequired',
  PRODUCT_ID_INVALID: 'errors.order.productIdInvalid',
  QUANTITY_REQUIRED: 'errors.order.quantityRequired',
  QUANTITY_MIN: 'errors.order.quantityMin',
  QUANTITY_INTEGER: 'errors.order.quantityInteger',
  PRICE_REQUIRED: 'errors.order.priceRequired',
  PRICE_MIN: 'errors.order.priceMin',
  PRICE_MAX: 'errors.order.priceMax',
} as const
