/** Path of a store's balance (stage 17, `analytics/balance`), without the locale: the i18n `Link` adds it. */
export function balanceHref(subdomain: string): string {
  return `/stores/${subdomain}/analytics/balance`;
}
