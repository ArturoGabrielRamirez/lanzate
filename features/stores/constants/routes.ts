export const STORES_REVALIDATE_DASHBOARD_PATH = '/[locale]/dashboard';
export const STORES_REVALIDATE_PATH = '/[locale]/stores';

export const STORE_SETTINGS_SECTIONS = {
  GENERAL: 'general',
  PAYMENTS: 'payments',
  SHIPPING: 'shipping',
  POS: 'pos',
  ALERTS: 'alerts',
  APPEARANCE: 'appearance',
  LEGAL: 'legal',
  DANGER: 'danger',
} as const;

export type StoreSettingsSection = typeof STORE_SETTINGS_SECTIONS[keyof typeof STORE_SETTINGS_SECTIONS];

export function getStoreSettingsPath(
  subdomain: string,
  section: StoreSettingsSection = STORE_SETTINGS_SECTIONS.GENERAL
) {
  return `/stores/${subdomain}/settings/${section}`;
}
