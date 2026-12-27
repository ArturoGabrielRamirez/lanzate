import type { StatusTone } from '@/features/global/types/status-badge.types';
import type { SaleEventDisplayStatus } from '@/features/sale-events/types';

/**
 * StatusBadge tone of each derived display status of a campaign: running is the healthy one,
 * scheduled is informational, paused needs a decision (warning), and expired / archived are over
 * (muted, as their old grey badges were).
 */
export const SALE_EVENT_DISPLAY_STATUS_TONE: Record<SaleEventDisplayStatus, StatusTone> = {
  RUNNING: 'success',
  SCHEDULED: 'info',
  PAUSED: 'warning',
  EXPIRED: 'muted',
  ARCHIVED: 'muted',
};
