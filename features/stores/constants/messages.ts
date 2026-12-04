/**
 * Stores Messages Constants
 *
 * This file contains all user-facing message keys used across
 * the stores feature. Values are next-intl translation keys
 * so the client can call t(result.message) to display the translated string.
 */

/**
 * Success Message Keys
 *
 * Translation keys for successful store operations.
 */
export const STORE_SUCCESS_MESSAGES = {
  CREATED: 'success.store.created',
  DELETED: 'success.store.deleted',
  FOUND: 'success.store.found',
  DATA_LOADED: 'success.store.dataLoaded',
  PUBLIC_DATA_FETCHED: 'success.store.publicDataFetched',
  MEDIA_UPDATED: 'success.store.mediaUpdated',
  GENERAL_SETTINGS_UPDATED: 'success.store.generalSettingsUpdated',
  BASIC_INFO_UPDATED: 'success.store.basicInfoUpdated',
} as const;

export const BRANCH_SUCCESS_MESSAGES = {
  CREATED: 'success.branch.created',
  UPDATED: 'success.branch.updated',
  DELETED: 'success.branch.deleted',
  FETCHED: 'success.branch.fetched',
  STOCK_SUMMARY_FETCHED: 'success.branch.stockSummaryFetched',
  TOP_PRODUCTS_FETCHED: 'success.branch.topProductsFetched',
  SETUP_STATUS_FETCHED: 'success.branch.setupStatusFetched',
  MAIN_SET: 'success.branch.mainSet',
} as const;

export const BRANCH_PAYMENT_METHODS_SUCCESS_MESSAGES = {
  FETCHED: 'success.branchPaymentMethods.fetched',
  UPDATE_SUCCESS: 'success.branchPaymentMethods.updated',
} as const;

/**
 * Error Message Keys
 *
 * Translation keys for failed store operations.
 */
export const STORE_ERROR_MESSAGES = {
  NOT_AUTHENTICATED: 'errors.store.notAuthenticated',
  NOT_FOUND: 'errors.store.notFound',
  /** Part of the store, but without the permission the action asks for. */
  NO_PERMISSION: 'errors.store.noPermission',
  DISABLED: 'errors.store.disabled',
  CLOSED: 'errors.store.closed',
  SUBDOMAIN_REQUIRED: 'errors.store.subdomainRequired',
  SUBDOMAIN_RESERVED: 'errors.store.subdomainReserved',
  STORE_ID_REQUIRED: 'errors.store.storeIdRequired',
  LIMIT_REACHED_FREE: 'errors.store.limitReached.free',
  LIMIT_REACHED_PRO: 'errors.store.limitReached.pro',
  LIMIT_REACHED_EXCEEDED: 'errors.store.limitReached.exceeded',
  GENERIC_ERROR: 'errors.store.genericError',
  GENERAL_SETTINGS_UPDATE_FAILED: 'errors.store.generalSettingsUpdateFailed',
  INVALID_CHECKOUT_MODE: 'errors.store.invalidCheckoutMode',
  ALREADY_CLOSED: 'errors.store.alreadyClosed',
  HAS_OPEN_ORDERS: 'errors.store.hasOpenOrders',
  OWNER_PENDING_DELETION: 'errors.store.ownerPendingDeletion',
  /** Closing a store that still has open cash shifts (cajas spec §4.12). */
  HAS_OPEN_CASH_SHIFTS: 'errors.store.hasOpenCashShifts',
} as const;

export const BRANCH_ERROR_MESSAGES = {
  LIMIT_REACHED_FREE: 'errors.branch.limitReached.free',
  LIMIT_REACHED_PRO: 'errors.branch.limitReached.pro',
  LIMIT_REACHED_EXCEEDED: 'errors.branch.limitReached.exceeded',
  MAIN_ALREADY_EXISTS: 'errors.branch.mainAlreadyExists',
  NAME_TAKEN: 'errors.branch.nameTaken',
  GENERIC_ERROR: 'errors.branch.genericError',
  NOT_FOUND: 'errors.branch.notFound',
  UPDATE_FAILED: 'errors.branch.updateFailed',
  DELETE_FAILED: 'errors.branch.deleteFailed',
  CANNOT_DELETE_LAST: 'errors.branch.cannotDeleteLast',
  CANNOT_DELETE_MAIN: 'errors.branch.cannotDeleteMain',
  SETUP_NOT_FOUND: 'errors.branch.setupNotFound',
  STOCK_RESOLUTION_REQUIRED: 'errors.branch.stockResolutionRequired',
  INVALID_STOCK_RESOLUTION_TYPE: 'errors.branch.invalidStockResolutionType',
  INVALID_DESTINATION_BRANCH: 'errors.branch.invalidDestinationBranch',
  HAS_OPEN_ORDERS: 'errors.branch.hasOpenOrders',
  NEW_MAIN_SAME_AS_CURRENT: 'errors.branch.newMainSameAsCurrent',
  OWNER_PENDING_DELETION: 'errors.branch.ownerPendingDeletion',
  /** Archiving a branch with an open cash shift (cajas spec §4.12, S7). */
  HAS_OPEN_CASH_SHIFTS: 'errors.branch.hasOpenCashShifts',
  /** Archiving a branch with cash left in one of its registers — withdraw it first (S7). */
  HAS_CASH_IN_REGISTERS: 'errors.branch.hasCashInRegisters',
  /** Archiving a branch with `PENDING` supplier payments on its registers (S7). */
  HAS_SUPPLIER_PAYMENTS: 'errors.branch.hasSupplierPayments',
} as const;

export const BRANCH_PAYMENT_METHODS_ERROR_MESSAGES = {
  UPDATE_FAILED: 'errors.branchPaymentMethods.updateFailed',
} as const;

export const STORE_THEME_SUCCESS_MESSAGES = {
  CREATED: 'success.storeTheme.created',
  UPDATED: 'success.storeTheme.updated',
  ACTIVATED: 'success.storeTheme.activated',
  DELETED: 'success.storeTheme.deleted',
  FETCHED: 'success.storeTheme.fetched',
} as const;

export const STORE_THEME_ERROR_MESSAGES = {
  NOT_FOUND: 'errors.storeTheme.notFound',
  CANNOT_DELETE_ACTIVE: 'errors.storeTheme.cannotDeleteActive',
  CREATE_FAILED: 'errors.storeTheme.createFailed',
  UPDATE_FAILED: 'errors.storeTheme.updateFailed',
  ACTIVATE_FAILED: 'errors.storeTheme.activateFailed',
  DELETE_FAILED: 'errors.storeTheme.deleteFailed',
} as const;

export const CHECKOUT_SETTINGS_SUCCESS_MESSAGES = {
  FETCHED: 'success.checkoutSettings.fetched',
  UPDATED: 'success.checkoutSettings.updated',
} as const;

export const CHECKOUT_SETTINGS_ERROR_MESSAGES = {
  NOT_FOUND: 'errors.checkoutSettings.notFound',
  UPDATE_FAILED: 'errors.checkoutSettings.updateFailed',
  INVALID_AMOUNT: 'errors.checkoutSettings.invalidAmount',
  MAXIMUM_NOT_ABOVE_MINIMUM: 'errors.checkoutSettings.maximumNotAboveMinimum',
} as const;

export const STORE_LEGAL_CONTENT_SUCCESS_MESSAGES = {
  FETCHED: 'success.storeLegalContent.fetched',
  PUBLISHED: 'success.storeLegalContent.published',
} as const;

export const STORE_LEGAL_CONTENT_ERROR_MESSAGES = {
  NOT_FOUND: 'errors.storeLegalContent.notFound',
  UPDATE_FAILED: 'errors.storeLegalContent.updateFailed',
} as const;
