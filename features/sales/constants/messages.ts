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

export const ORDER_SUCCESS_MESSAGES = {
  CREATED: 'success.order.created',
  CHECKOUT_CREATED: 'success.order.checkoutCreated',
  CANCELLED: 'success.order.cancelled',
  REFUNDED: 'success.order.refunded',
  REFUND_ITEMS_ASSIGNED: 'success.order.refundItemsAssigned',
  FETCHED: 'success.order.fetched',
  UPDATED: 'success.order.updated',
  MP_PAYMENT_VERIFIED: 'success.order.mpPaymentVerified',
  MP_PAYMENT_STILL_PENDING: 'success.order.mpPaymentStillPending',
  RESERVATION_EXTENDED: 'success.order.reservationExtended',
  REOPENED: 'success.order.reopened',
} as const

export const ORDER_ERROR_MESSAGES = {
  NOT_AUTHENTICATED: 'errors.order.notAuthenticated',
  NOT_FOUND: 'errors.order.notFound',
  PICKUP_BRANCH_INVALID: 'errors.order.pickupBranchInvalid',
  MP_NOT_CONNECTED: 'errors.order.mpNotConnected',
  MP_UNAVAILABLE: 'errors.order.mpUnavailable',
  RESERVATION_NOT_EXTENDABLE: 'errors.order.reservationNotExtendable',
  NOT_REOPENABLE: 'errors.order.notReopenable',
  REOPEN_STOCK_DEDUCTED: 'errors.order.reopenStockDeducted',
  REOPEN_HANDED_OVER: 'errors.order.reopenHandedOver',
  STORE_OWNER_PENDING_DELETION: 'errors.order.storeOwnerPendingDeletion',
  PROMO_ENDED: 'errors.order.promoEnded',
  PRICES_CHANGED: 'errors.order.pricesChanged',
  SURCHARGE_CHANGED: 'errors.order.surchargeChanged',
  PAYMENT_INSUFFICIENT: 'errors.order.paymentInsufficient',
  PAYMENT_OVERPAID_NON_CASH: 'errors.order.paymentOverpaidNonCash',
  BELOW_MINIMUM: 'errors.order.belowMinimum',
  PAYMENT_METHOD_NOT_ENABLED: 'errors.order.paymentMethodNotEnabled',
  MULTIPLE_PAYMENTS_NOT_ENABLED: 'errors.order.multiplePaymentsNotEnabled',
  PAY_LATER_NOT_ENABLED: 'errors.order.payLaterNotEnabled',
  RESERVATIONS_NOT_ENABLED: 'errors.order.reservationsNotEnabled',
  RESERVATION_DEPOSIT_REQUIRED: 'errors.order.reservationDepositRequired',
  PREORDER_NOT_AVAILABLE: 'errors.order.preorderNotAvailable',
  INSUFFICIENT_STOCK: 'errors.order.insufficientStock',
  RESERVED_STOCK_GONE: 'errors.order.reservedStockGone',
  EXPIRED_HANDOVER_CONFIRMATION_REQUIRED: 'errors.order.expiredHandoverConfirmationRequired',
  UNPAID_HANDOVER_CONFIRMATION_REQUIRED: 'errors.order.unpaidHandoverConfirmationRequired',
  UNPAID_HANDOVER_NOT_ALLOWED: 'errors.order.unpaidHandoverNotAllowed',
  FULFILLMENT_TRANSITION_NOT_ALLOWED: 'errors.order.fulfillmentTransitionNotAllowed',
  FULFILLMENT_CHANGED: 'errors.order.fulfillmentChanged',
  CANCELLED_ORDER_FULFILLMENT: 'errors.order.cancelledOrderFulfillment',
  RETURN_BRANCH_REQUIRED: 'errors.order.returnBranchRequired',
  RETURN_BRANCH_INVALID: 'errors.order.returnBranchInvalid',
  EXPIRED_CONFIRMATION_REQUIRED: 'errors.order.expiredConfirmationRequired',
  PRODUCT_UNAVAILABLE: 'errors.order.productUnavailable',
  ORDER_ALREADY_PAID: 'errors.order.alreadyPaid',
  MP_PAYMENT_NOT_APPROVED: 'errors.order.mpPaymentNotApproved',
  MP_PAYMENT_AMOUNT_MISMATCH: 'errors.order.mpPaymentAmountMismatch',
  MP_PAYMENT_CURRENCY_MISMATCH: 'errors.order.mpPaymentCurrencyMismatch',
  MP_PAYMENT_WRONG_STORE: 'errors.order.mpPaymentWrongStore',
  MP_PAYMENT_ALREADY_USED: 'errors.order.mpPaymentAlreadyUsed',
  MP_PAYMENT_VERIFICATION_UNAVAILABLE: 'errors.order.mpPaymentVerificationUnavailable',
  REFUND_ITEMS_INVALID: 'errors.order.refundItemsInvalid',
  REFUND_ITEM_NOT_IN_ORDER: 'errors.order.refundItemNotInOrder',
  REFUND_ITEM_QUANTITY_EXCEEDED: 'errors.order.refundItemQuantityExceeded',
  MP_REFUND_ALREADY_REFUNDED: 'errors.order.mpRefundAlreadyRefunded',
  MP_REFUND_IN_PROGRESS: 'errors.order.mpRefundInProgress',
  MP_REFUND_UNCONFIRMED: 'errors.order.mpRefundUnconfirmed',
  MP_REFUND_PARTIAL_NOT_SUPPORTED: 'errors.order.mpRefundPartialNotSupported',
  MP_REFUND_EXCEEDS_BALANCE: 'errors.order.mpRefundExceedsBalance',
  MP_REFUND_AMOUNT_MUST_BE_POSITIVE: 'errors.order.mpRefundAmountMustBePositive',
  REFUND_NOT_ASSIGNABLE: 'errors.order.refundNotAssignable',
  REFUND_ITEMS_ALREADY_ASSIGNED: 'errors.order.refundItemsAlreadyAssigned',
} as const

export const ORDER_VALIDATION_MESSAGES = {
  STORE_ID_REQUIRED: 'errors.order.storeIdRequired',
  BRANCH_ID_REQUIRED: 'errors.order.branchIdRequired',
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
  CLIENT_REFERENCE_ID_INVALID: 'errors.order.clientReferenceIdInvalid',
  OFFLINE_QUEUED_AT_INVALID: 'errors.order.offlineQueuedAtInvalid',
  OFFLINE_CLIENT_REFERENCE_REQUIRED: 'errors.order.offlineClientReferenceRequired',
  CHECKOUT_MODE_INVALID: 'errors.order.checkoutModeInvalid',
  FULFILLMENT_TYPE_INVALID: 'errors.order.fulfillmentTypeInvalid',
  DELIVERY_ADDRESS_REQUIRED: 'errors.order.deliveryAddressRequired',
  PAYMENT_METHOD_INVALID: 'errors.order.paymentMethodInvalid',
  PAYMENT_AMOUNT_MIN: 'errors.order.paymentAmountMin',
} as const
