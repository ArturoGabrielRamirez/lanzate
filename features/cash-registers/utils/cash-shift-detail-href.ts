/** Path of a shift's detail inside a store (stage 13), without the locale: the i18n `Link` adds it. */
export function cashShiftDetailHref(subdomain: string, shiftId: string): string {
  return `/stores/${subdomain}/operations/cash-registers/shifts/${shiftId}`;
}
