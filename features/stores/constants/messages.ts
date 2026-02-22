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
} as const;

/**
 * Error Message Keys
 *
 * Translation keys for failed store operations.
 */
export const STORE_ERROR_MESSAGES = {
  NOT_AUTHENTICATED: 'errors.store.notAuthenticated',
  NOT_FOUND: 'errors.store.notFound',
  SUBDOMAIN_REQUIRED: 'errors.store.subdomainRequired',
  STORE_ID_REQUIRED: 'errors.store.storeIdRequired',
  GENERIC_ERROR: 'errors.store.genericError',
} as const;
