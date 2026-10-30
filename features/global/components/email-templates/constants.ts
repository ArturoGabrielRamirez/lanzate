/**
 * Email Template Design Constants
 *
 * Shared visual tokens used by every branded email, so a style change is made once.
 * Email clients do not support oklch or CSS variables, so every color is a hex value
 * chosen to match the app's dark theme (warm near-black surfaces, orange primary).
 *
 * LOGO_URL     - always production (image must be publicly accessible for email clients)
 * LANZATE_URL  - always production (used for footer links and branding)
 * APP_URL      - dynamic: uses NEXT_PUBLIC_APP_URL in dev so reply links open on localhost
 */

import { BRAND_LOGO_URL } from '@/features/global/constants/brand-assets.constants';

export const LOGO_URL = BRAND_LOGO_URL;
export const LANZATE_URL = 'https://lanzate.app';
export const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://lanzate.app';

export const EMAIL_COLORS = {
  page: '#0f0c0b',
  card: '#1a1614',
  panel: '#141110',
  border: '#302824',
  text: '#f3ece8',
  muted: '#a39690',
  faint: '#6f645e',
  primary: '#fa6c4b',
  primaryText: '#ffffff',
  danger: '#ef4444',
  success: '#10b981',
  warning: '#f59e0b',
  info: '#3b82f6',
} as const;

export const EMAIL_FONTS = {
  sans: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
  mono: "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Courier New', monospace",
} as const;

/** Kept for the templates written before EMAIL_COLORS existed. */
export const BRAND_COLOR = EMAIL_COLORS.primary;
export const BG_DARK = EMAIL_COLORS.card;
export const BORDER_DARK = EMAIL_COLORS.border;

export const EMAIL_ROLE_LABELS: Record<'MANAGER' | 'EMPLOYEE', string> = {
  MANAGER: 'Encargado (Manager)',
  EMPLOYEE: 'Empleado',
};
