/**
 * Absolute URL of the store's withdrawal requests in the admin panel, for the
 * owner's email. Built from NEXT_PUBLIC_APP_URL (the one base URL configured,
 * like the signup and invitation emails), never from request headers.
 */
export function buildWithdrawalPanelUrl(subdomain: string, requestId?: string): string {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://lanzate.app'
  const path = `/es/stores/${subdomain}/orders/withdrawals${requestId ? `/${requestId}` : ''}`
  return `${baseUrl}${path}`
}
