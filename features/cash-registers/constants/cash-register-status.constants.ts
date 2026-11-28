import type { CashRegisterSummaryRow } from '@/features/cash-registers/types/cash-registers.types';
import type { StatusTone } from '@/features/global/types/status-badge.types';

/** Tone of the status badge of each register status (spec §6.3): free is fine, in use is informational, blocked by the plan needs attention. */
export const CASH_REGISTER_STATUS_TONE: Record<CashRegisterSummaryRow['status'], StatusTone> = {
  FREE: 'success',
  IN_USE: 'info',
  PLAN_BLOCKED: 'warning',
};
