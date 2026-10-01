/**
 * Marketplace Messages Constants
 *
 * Translation keys for marketplace (MercadoPago split-payments) operations.
 * Values are next-intl translation keys so the client can call
 * t(result.message) to display the translated string.
 */

export const MARKETPLACE_SUCCESS_MESSAGES = {
  CONNECT_URL_CREATED: 'marketplace.success.connectUrlCreated',
  DISCONNECTED: 'marketplace.success.disconnected',
  STATUS_FETCHED: 'marketplace.success.statusFetched',
} as const;

export const MARKETPLACE_ERROR_MESSAGES = {
  NOT_AUTHENTICATED: 'marketplace.errors.notAuthenticated',
  NOT_OWNER: 'marketplace.errors.notOwner',
  STORE_NOT_FOUND: 'marketplace.errors.storeNotFound',
  NOT_CONNECTED: 'marketplace.errors.notConnected',
  ALREADY_CONNECTED: 'marketplace.errors.alreadyConnected',
  OAUTH_EXCHANGE_FAILED: 'marketplace.errors.oauthExchangeFailed',
  MP_API_ERROR: 'marketplace.errors.mpApiError',
  CONFIG_MISSING: 'marketplace.errors.configMissing',
  GENERIC_ERROR: 'marketplace.errors.genericError',
} as const;
