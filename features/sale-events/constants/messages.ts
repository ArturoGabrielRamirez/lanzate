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
  OWNER_PENDING_DELETION: 'errors.saleEvents.ownerPendingDeletion',
  INVALID_TARGETS: 'errors.saleEvents.invalidTargets',
  TARGET_CONFLICT: 'errors.saleEvents.targetConflict',
} as const;

export const SALE_EVENT_FLYER_MESSAGES = {
  FLYER_GENERATION_FAILED: 'errors.saleEvents.flyer.generationFailed',
  FLYER_UNAUTHORIZED: 'errors.saleEvents.flyer.unauthorized',
  FLYER_INVALID_STATE: 'errors.saleEvents.flyer.invalidState',
} as const;
