/**
 * Cart Constants
 *
 * Shared constants for the storefront cart feature.
 */

/** localStorage key prefix — full key is `${CART_STORAGE_KEY_PREFIX}${storeId}` */
export const CART_STORAGE_KEY_PREFIX = 'sf_cart_'

/** Maximum quantity a buyer can add for a single line item. */
export const CART_MAX_QUANTITY = 99

/**
 * Most distinct products a storefront order can have — checked by the server,
 * together with CART_MAX_QUANTITY per line (sales-bajo-order-limits.md). The
 * texts of errors.order.cartQuantityMax / cartItemsMax repeat both numbers.
 */
export const STOREFRONT_MAX_ORDER_LINES = 50
