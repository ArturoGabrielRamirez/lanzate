/**
 * Authentication Messages Constants
 *
 * This file contains all success and error message keys used across
 * the authentication feature. Values are next-intl translation keys
 * so the client can call t(result.message) to display the translated string.
 */

export const AUTH_SUCCESS_MESSAGES = {
  SIGNUP: "auth.success.signup",
  LOGIN: "auth.success.login",
  LOGIN_FIRST_TIME: "auth.success.loginFirstTime",
  LOGOUT: "auth.success.logout",
  PASSWORD_RESET_REQUEST: "auth.success.passwordResetRequest",
  PASSWORD_RESET: "auth.success.passwordReset",
  PASSWORD_RESET_SHORT: "auth.success.passwordResetShort",
  PROFILE_UPDATE: "auth.success.profileUpdate",
  EMAIL_UPDATE: "auth.success.emailUpdate",
  PASSWORD_UPDATE: "auth.success.passwordUpdate",
  OAUTH_INITIATED: "auth.success.oauthInitiated",
  PASSWORD_CHANGE: "auth.success.passwordChange",
  PASSWORD_CHANGE_SHORT: "auth.success.passwordChangeShort",
  PASSWORD_SETUP: "auth.success.passwordSetup",
  EMAIL_CHANGE_REQUEST: "auth.success.emailChangeRequest",
  EMAIL_CHANGE_CANCELLED: "auth.success.emailChangeCancelled",
  EMAIL_CHANGE_COMPLETED: "auth.success.emailChangeCompleted",
  EMAIL_CHANGE_RESENT: "auth.success.emailChangeResent",
  RESEND_SIGNUP_CONFIRMATION: "auth.success.resendSignupConfirmation",
  OTP_SENT: "auth.success.otpSent",
  OTP_VERIFIED: "auth.success.otpVerified",
  IDENTITY_UNLINKED: "auth.success.identityUnlinked",
} as const;

export const AUTH_ERROR_MESSAGES = {
  INVALID_CREDENTIALS: "auth.errors.invalidCredentials",
  USER_ALREADY_EXISTS: "auth.errors.userAlreadyExists",
  USER_NOT_FOUND: "auth.errors.userNotFound",
  WEAK_PASSWORD: "auth.errors.weakPassword",
  PASSWORDS_DO_NOT_MATCH: "auth.errors.passwordsDoNotMatch",
  INVALID_EMAIL: "auth.errors.invalidEmail",
  INVALID_TOKEN: "auth.errors.invalidToken",
  SESSION_EXPIRED: "auth.errors.sessionExpired",
  UNAUTHORIZED: "auth.errors.unauthorized",
  GENERIC_ERROR: "auth.errors.genericError",
  NETWORK_ERROR: "auth.errors.networkError",
  OAUTH_ERROR: "auth.errors.oauthError",
  OAUTH_CANCELLED: "auth.errors.oauthCancelled",
  EMAIL_IN_USE: "auth.errors.emailInUse",
  RATE_LIMIT_EXCEEDED: "auth.errors.rateLimitExceeded",
  NOT_AUTHENTICATED: "auth.errors.notAuthenticated",
  NO_REDIRECT_URL: "auth.errors.noRedirectUrl",
  EMAIL_CHANGE_ALREADY_PENDING: "auth.errors.emailChangeAlreadyPending",
  EMAIL_CHANGE_NOT_FOUND: "auth.errors.emailChangeNotFound",
  EMAIL_CHANGE_EXPIRED: "auth.errors.emailChangeExpired",
  SAME_EMAIL: "auth.errors.sameEmail",
  SAME_PASSWORD: "auth.errors.samePassword",
  SAME_PASSWORD_RESET: "auth.errors.samePasswordReset",
  EMAIL_NOT_CONFIRMED: "auth.errors.emailNotConfirmed",
  OTP_SEND_FAILED: "auth.errors.otpSendFailed",
  OTP_INVALID: "auth.errors.otpInvalid",
  OTP_EXPIRED: "auth.errors.otpExpired",
  OTP_ALREADY_USED: "auth.errors.otpAlreadyUsed",
  IDENTITY_UNLINK_FAILED: "auth.errors.identityUnlinkFailed",
} as const;

export const AUTH_VALIDATION_MESSAGES = {
  EMAIL_REQUIRED: "auth.validation.email.required",
  EMAIL_INVALID: "auth.validation.email.invalid",
  PASSWORD_REQUIRED: "auth.validation.password.required",
  PASSWORD_MIN_LENGTH: "auth.validation.password.minLength",
  PASSWORD_UPPERCASE: "auth.validation.password.uppercase",
  PASSWORD_NUMBER: "auth.validation.password.number",
  CONFIRM_PASSWORD_REQUIRED: "auth.validation.password.confirmRequired",
  PASSWORDS_MUST_MATCH: "auth.validation.password.mustMatch",
  PASSWORD_MUST_DIFFER: "auth.validation.password.mustDiffer",
  PROFILE_AT_LEAST_ONE_FIELD: "auth.validation.profile.atLeastOneField",
  NEW_EMAIL_REQUIRED: "auth.validation.email.newRequired",
  SAME_EMAIL: "auth.validation.email.sameEmail",
  OTP_REQUIRED: "auth.validation.otp.required",
  OTP_LENGTH: "auth.validation.otp.length",
  OTP_DIGITS_ONLY: "auth.validation.otp.digitsOnly",
} as const;

export const AUTH_OAUTH_UI_MESSAGES = {
  GOOGLE_LOADING: "auth.oauthUi.googleLoading",
  GOOGLE_CONNECTING: "auth.oauthUi.googleConnecting",
  GOOGLE_REDIRECTING: "auth.oauthUi.googleRedirecting",
  GOOGLE_ERROR: "auth.oauthUi.googleError",
  NO_REDIRECT_URL: "auth.oauthUi.noRedirectUrl",
  UNEXPECTED_ERROR: "auth.oauthUi.unexpectedError",
  GOOGLE_BUTTON: "auth.oauthUi.googleButton",
  FACEBOOK_LOADING: "auth.oauthUi.facebookLoading",
  FACEBOOK_CONNECTING: "auth.oauthUi.facebookConnecting",
  FACEBOOK_REDIRECTING: "auth.oauthUi.facebookRedirecting",
  FACEBOOK_ERROR: "auth.oauthUi.facebookError",
  FACEBOOK_BUTTON: "auth.oauthUi.facebookButton",
} as const;
