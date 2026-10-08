/**
 * Profile Messages Constants
 *
 * This file contains all user-facing message keys used across
 * the profile feature. Values are next-intl translation keys
 * so the client can call t(result.message) to display the translated string.
 */

/**
 * Success Message Keys
 *
 * Translation keys for successful profile operations.
 */
export const PROFILE_SUCCESS_MESSAGES = {
  HEADER_FETCHED: 'profile.success.headerFetched',
  DELETION_REQUESTED: 'profile.success.deletionRequested',
  DELETION_CANCELLED: 'profile.success.deletionCancelled',
  DELETION_STATUS_FETCHED: 'profile.success.deletionStatusFetched',
  AVATAR_UPDATED: 'profile.success.avatarUpdated',
  BANNER_UPDATED: 'profile.success.bannerUpdated',
  ACCOUNT_DELETED: 'profile.success.accountDeleted',
} as const;

/**
 * Error Message Keys
 *
 * Translation keys for failed profile operations.
 */
export const PROFILE_ERROR_MESSAGES = {
  NOT_AUTHENTICATED: 'profile.errors.notAuthenticated',
  USER_NOT_FOUND: 'profile.errors.userNotFound',
  GENERIC_ERROR: 'profile.errors.genericError',
  DELETION_USER_NOT_FOUND: 'profile.errors.deletionUserNotFound',
  DELETION_INVALID_PASSWORD: 'profile.errors.deletionInvalidPassword',
  DELETION_OTP_NOT_VERIFIED: 'profile.errors.deletionOtpNotVerified',
  DELETION_HAS_OPEN_ORDERS: 'profile.errors.deletionHasOpenOrders',
  AVATAR_UPDATE_FAILED: 'profile.errors.avatarUpdateFailed',
  BANNER_UPDATE_FAILED: 'profile.errors.bannerUpdateFailed',
  INVALID_URL: 'profile.errors.invalidUrl',
} as const;

/**
 * Validation Message Keys
 *
 * Translation keys for Yup schema validation errors in profile forms.
 */
export const PROFILE_VALIDATION_MESSAGES = {
  DELETION_REASON_REQUIRED: 'profile.validation.deletion.reasonRequired',
  DELETION_REASON_MIN_LENGTH: 'profile.validation.deletion.reasonMinLength',
  DELETION_CONFIRM_REQUIRED: 'profile.validation.deletion.confirmRequired',
} as const;
