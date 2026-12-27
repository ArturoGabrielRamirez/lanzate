/** Path (without the locale prefix) of the reports page of a store, filtered on the pending reports. */
export function expiryPendingReportsHref(subdomain: string): string {
  return `/stores/${subdomain}/products/expiry/reports?status=PENDING`;
}
