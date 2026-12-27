/** Path of the cash registers screen inside a store, without the locale: the i18n `Link` adds it. */
export function cashRegistersScreenHref(subdomain: string): string {
  return `/stores/${subdomain}/operations/cash-registers`;
}
