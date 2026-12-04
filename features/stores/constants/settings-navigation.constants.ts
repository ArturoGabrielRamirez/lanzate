import { STORE_SETTINGS_SECTIONS } from '@/features/stores/constants/routes';
import type { StoreSettingsSection } from '@/features/stores/constants/routes';

/**
 * The settings screen that follows each one inside its sidebar group (Tienda: general, apariencia,
 * legales; Ventas: cobros, envíos, punto de venta). The last screen of a group has no entry.
 */
export const STORE_SETTINGS_NEXT: Partial<Record<StoreSettingsSection, StoreSettingsSection>> = {
  [STORE_SETTINGS_SECTIONS.GENERAL]: STORE_SETTINGS_SECTIONS.APPEARANCE,
  [STORE_SETTINGS_SECTIONS.APPEARANCE]: STORE_SETTINGS_SECTIONS.LEGAL,
  [STORE_SETTINGS_SECTIONS.PAYMENTS]: STORE_SETTINGS_SECTIONS.SHIPPING,
  [STORE_SETTINGS_SECTIONS.SHIPPING]: STORE_SETTINGS_SECTIONS.POS,
};

/** Anchor ids of the cards of the long settings screens (used by the short index at the top). */
export const STORE_SETTINGS_ANCHORS = {
  MERCADOPAGO: 'mercadopago',
  PAYMENT_OPTIONS: 'payment-options',
  RESERVATION_DEADLINES: 'reservation-deadlines',
  POS_CHECKOUT: 'pos-checkout',
  POS_PERMISSIONS: 'pos-permissions',
  POS_DISPLAY: 'pos-display',
  POS_CASH: 'pos-cash',
} as const;
