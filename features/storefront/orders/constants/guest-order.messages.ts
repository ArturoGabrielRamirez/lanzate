/**
 * Guest Order Messages Constants
 *
 * Translation keys for user-facing messages in the guest checkout flow.
 * Values are next-intl keys — clients call t(result.message) to display.
 */

export const GUEST_ORDER_SUCCESS_MESSAGES = {
  GUEST_ORDER_CREATED: 'success.guestOrder.created',
} as const

export const GUEST_ORDER_ERROR_MESSAGES = {
  GUEST_ORDER_FAILED: 'errors.guestOrder.failed',
  INSUFFICIENT_STOCK: 'errors.guestOrder.insufficientStock',
  INVALID_BRANCH: 'errors.guestOrder.invalidBranch',
  MP_PREFERENCE_FAILED: 'errors.guestOrder.mpPreferenceFailed',
  BRANCH_NOT_FOUND: 'errors.guestOrder.branchNotFound',
  STORE_PENDING_DELETION: 'errors.guestOrder.storePendingDeletion',
  STOREFRONT_CLOSED: 'errors.guestOrder.storefrontClosed',
  GUEST_CHECKOUT_DISABLED: 'errors.guestOrder.guestCheckoutDisabled',
  // The signed-in checkout found no session at confirm time (it closed after the page opened)
  SESSION_EXPIRED: 'errors.guestOrder.sessionExpired',
  MP_ORDER_NOT_PAYABLE: 'errors.guestOrder.mpOrderNotPayable',
  MP_ORDER_ALREADY_PAID: 'errors.guestOrder.mpOrderAlreadyPaid',
  MP_NOT_SELECTED: 'errors.guestOrder.mpNotSelected',
  MP_ORDER_EXPIRED: 'errors.guestOrder.mpOrderExpired',
  TOO_MANY_PENDING_ORDERS: 'errors.guestOrder.tooManyPendingOrders',
  TOO_MANY_PENDING_ORDERS_FROM_IP: 'errors.guestOrder.tooManyPendingOrdersFromIp',
  TOO_MANY_ORDERS: 'errors.guestOrder.tooManyOrders',
  BOT_DETECTED: 'errors.guestOrder.botDetected',
  TOO_MANY_MP_REQUESTS: 'errors.guestOrder.tooManyMpRequests',
} as const

export const STOREFRONT_MP_SUCCESS_MESSAGES = {
  LINK_READY: 'success.storefrontMp.linkReady',
  RETURN_CHECKED: 'success.storefrontMp.returnChecked',
} as const
