export const MP_PORTAL_ACTIVITIES_URL = 'https://www.mercadopago.com.ar/activities';

export const PAYMENT_STATUS_BADGE_VARIANT: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  approved: 'default',
  pending: 'secondary',
  in_process: 'secondary',
  rejected: 'destructive',
  cancelled: 'destructive',
};
