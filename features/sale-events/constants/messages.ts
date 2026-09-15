/**
 * Sale Events Messages Constants
 *
 * Translation keys for sale event operations.
 * Values are next-intl keys — clients call t(key) to display the translated string.
 */

export const SALE_EVENT_SUCCESS_MESSAGES = {
  CREATED: 'success.saleEvents.created',
  UPDATED: 'success.saleEvents.updated',
  PAUSED: 'success.saleEvents.paused',
  RESUMED: 'success.saleEvents.resumed',
  ARCHIVED: 'success.saleEvents.archived',
} as const;

export const SALE_EVENT_ERROR_MESSAGES = {
  UNAUTHORIZED: 'errors.saleEvents.unauthorized',
  NOT_FOUND: 'errors.saleEvents.notFound',
  CREATE_FAILED: 'errors.saleEvents.createFailed',
  UPDATE_FAILED: 'errors.saleEvents.updateFailed',
  ACTION_FAILED: 'errors.saleEvents.actionFailed',
} as const;
