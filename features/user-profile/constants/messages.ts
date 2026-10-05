/**
 * User Profile Messages Constants
 *
 * Spanish success/error strings for all user-profile actions.
 * These are next-intl translation keys that the client calls
 * with t(result.message) to display the translated string.
 */

/**
 * Success message keys for user-profile operations.
 */
export const USER_PROFILE_SUCCESS_MESSAGES = {
  FOLLOWED: 'userProfile.success.followed',
  UNFOLLOWED: 'userProfile.success.unfollowed',
  PROFILE_UPDATED: 'userProfile.success.profileUpdated',
  USERNAME_UPDATED: 'userProfile.success.usernameUpdated',
  USERNAME_AVAILABLE: 'userProfile.success.usernameAvailable',
} as const;

/**
 * Error message keys for failed user-profile operations.
 */
export const USER_PROFILE_ERROR_MESSAGES = {
  NOT_AUTHENTICATED: 'userProfile.errors.notAuthenticated',
  PROFILE_NOT_FOUND: 'userProfile.errors.profileNotFound',
  ALREADY_FOLLOWING: 'userProfile.errors.alreadyFollowing',
  ACCOUNT_ANONYMIZED: 'userProfile.errors.accountAnonymized',
  NOT_FOLLOWING: 'userProfile.errors.notFollowing',
  CANNOT_FOLLOW_SELF: 'userProfile.errors.cannotFollowSelf',
  USERNAME_TAKEN: 'userProfile.errors.usernameTaken',
  USERNAME_INVALID: 'userProfile.errors.usernameInvalid',
  UPDATE_FAILED: 'userProfile.errors.updateFailed',
  GENERIC_ERROR: 'userProfile.errors.genericError',
} as const;

/**
 * Validation message keys for Yup schema errors in user-profile forms.
 */
export const USER_PROFILE_VALIDATION_MESSAGES = {
  DISPLAY_NAME_MAX: 'userProfile.validation.displayNameMax',
  BIO_MAX: 'userProfile.validation.bioMax',
  LOCATION_MAX: 'userProfile.validation.locationMax',
  FOLLOWING_ID_REQUIRED: 'userProfile.validation.followingIdRequired',
  USERNAME_FORMAT: 'userProfile.validation.usernameFormat',
  USERNAME_MIN: 'userProfile.validation.usernameMin',
  USERNAME_MAX: 'userProfile.validation.usernameMax',
  USERNAME_REQUIRED: 'userProfile.validation.usernameRequired',
  USERNAME_RESERVED: 'userProfile.validation.usernameReserved',
} as const;
