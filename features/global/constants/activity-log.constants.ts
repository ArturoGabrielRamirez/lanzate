/**
 * Activity Log Constants
 *
 * String constants for activity log actions and entity types.
 * Use these instead of magic strings when calling insertActivityLog.
 */

export const ACTIVITY_ACTIONS = {
  USER_SIGNUP: 'USER_SIGNUP',
  USER_LOGIN: 'USER_LOGIN',
  USER_LOGOUT: 'USER_LOGOUT',
  PASSWORD_RESET_REQUEST: 'PASSWORD_RESET_REQUEST',
  PASSWORD_RESET_COMPLETE: 'PASSWORD_RESET_COMPLETE',
  PASSWORD_CHANGE: 'PASSWORD_CHANGE',
  PASSWORD_SETUP: 'PASSWORD_SETUP',
  PROFILE_UPDATE: 'PROFILE_UPDATE',
  STORE_CREATED: 'STORE_CREATED',
  STORE_DELETED: 'STORE_DELETED',
} as const;

export const ENTITY_TYPES = {
  USER: 'USER',
  STORE: 'STORE',
} as const;
