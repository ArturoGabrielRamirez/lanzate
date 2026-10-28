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
} as const
