/**
 * Returns true for errors that should skip retries and go straight to requires_review.
 * These are structural failures where retrying will never succeed:
 * - Authentication errors (user not logged in)
 * - Validation / schema errors (bad data shape)
 * - Unique constraint violations not covered by idempotency (the service handles
 *   clientReferenceId P2002 as success, so a P2002 here is a genuine conflict)
 */
export function isNonRetryableError(message: string | undefined | null): boolean {
  if (!message) return false
  // Auth failure — session expired or user logged out
  if (message.includes('errors.order.notAuthenticated')) return true
  // Yup/schema validation errors propagated as translation keys
  if (message.includes('errors.order.') && !message.includes('stock') && !message.includes('inventory')) return true
  // Unique constraint not resolved by idempotency
  if (message.toLowerCase().includes('unique constraint') || message.includes('P2002')) return true
  return false
}
