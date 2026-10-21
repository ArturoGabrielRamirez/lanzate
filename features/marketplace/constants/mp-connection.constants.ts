import type { BadgeVariant } from '@/features/global/types/badge.types';

import type { MpConnectionStatus } from '@prisma/client';


export const MP_CONNECTION_BADGE_VARIANTS: Record<MpConnectionStatus, BadgeVariant> = {
  CONNECTED: 'success',
  PENDING: 'warning',
  NEEDS_REAUTH: 'danger',
  DISCONNECTED: 'muted',
};
