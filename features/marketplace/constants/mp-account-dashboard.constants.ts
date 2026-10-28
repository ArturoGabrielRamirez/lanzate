import type { BadgeVariant } from '@/features/global/types/badge.types';

export const MP_PORTAL_ACTIVITIES_URL = 'https://www.mercadopago.com.ar/activities';

export const PAYMENT_STATUS_BADGE_VARIANT: Record<string, BadgeVariant> = {
  approved: 'success',
  pending: 'warning',
  in_process: 'warning',
  rejected: 'danger',
  cancelled: 'danger',
};
