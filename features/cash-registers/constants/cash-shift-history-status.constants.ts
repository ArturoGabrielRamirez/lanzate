import type { StatusTone } from '@/features/global/types/status-badge.types';

/** Tone of each badge a closed shift in the history can carry. */
export const CASH_SHIFT_HISTORY_BADGE_TONE: Record<'conflict' | 'corrected' | 'autoClosed', StatusTone> = {
  conflict: 'warning',
  corrected: 'info',
  autoClosed: 'muted',
};
