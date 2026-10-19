/**
 * Email Template Design Constants
 *
 * Shared visual constants used across all branded email templates
 * to ensure consistent dark-theme styling and Lanzate branding.
 *
 * LOGO_URL     — always production (image must be publicly accessible for email clients)
 * LANZATE_URL  — always production (used for footer links and branding)
 * APP_URL      — dynamic: uses NEXT_PUBLIC_APP_URL in dev so reply links open on localhost
 */

import { BRAND_LOGO_URL } from '@/features/global/constants/brand-assets.constants';

export const LOGO_URL = BRAND_LOGO_URL;
export const BRAND_COLOR = '#e56c43';
export const BG_DARK = '#1a1a1a';
export const BORDER_DARK = '#2a2a2a';
export const LANZATE_URL = 'https://lanzate.app';
export const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://lanzate.app';

export const EMAIL_ROLE_LABELS: Record<'MANAGER' | 'EMPLOYEE', string> = {
  MANAGER: 'Encargado (Manager)',
  EMPLOYEE: 'Empleado',
};
