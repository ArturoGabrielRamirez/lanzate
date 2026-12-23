/**
 * Withdrawal request messages: next-intl keys, clients call t(result.message).
 */

export const WITHDRAWAL_REQUEST_SUCCESS_MESSAGES = {
  CREATED: 'success.withdrawal.created',
} as const

export const WITHDRAWAL_REQUEST_ERROR_MESSAGES = {
  BOT_DETECTED: 'errors.withdrawal.botDetected',
  STORE_NOT_FOUND: 'errors.withdrawal.storeNotFound',
  TOO_MANY_REQUESTS_FROM_IP: 'errors.withdrawal.tooManyFromIp',
  TOO_MANY_REQUESTS_FROM_EMAIL: 'errors.withdrawal.tooManyFromEmail',
  CODE_GENERATION_FAILED: 'errors.withdrawal.codeGenerationFailed',
} as const
