/**
 * Subscription Message Constants
 *
 * i18n keys for success and error messages in the subscriptions feature.
 */

export const SUBSCRIPTION_SUCCESS_MESSAGES = {
  AI_QUOTA_STATUS: 'success.ai.quotaStatus',
} as const;

export const SUBSCRIPTION_ERROR_MESSAGES = {
  AI_LIMIT_CALLS: 'errors.ai.limitReached.calls',
  AI_LIMIT_TOKENS: 'errors.ai.limitReached.tokens',
  AI_USAGE_UPSERT_FAILED: 'errors.ai.usageUpsertFailed',
} as const;
