import type { CashRegisterSummaryRow } from '@/features/cash-registers/types/cash-registers.types';
import type { BadgeVariant } from '@/features/global/types/badge.types';

import type { CashRegisterMode } from '@prisma/client';

/** Grid template shared by the cash-registers table header, its rows and its skeleton. */
export const CASH_REGISTER_ROW_GRID_CLASSNAME =
  'md:grid-cols-[2fr_1fr_1fr_152px] xl:grid-cols-[2fr_1fr_1fr_1.5fr_152px]';

/** Grid template of the pending supplier payments table (stage 16): supplier and note, register, amount, actions. */
export const SUPPLIER_PAYMENT_ROW_GRID_CLASSNAME = 'md:grid-cols-[2fr_1fr_1fr_120px]';

/** Placeholder rows of the cash-registers loading state. */
export const CASH_REGISTER_LIST_SKELETON_ROWS = 3;

/** Badge variant of each register status (spec §6.3). */
export const CASH_REGISTER_STATUS_BADGE_VARIANTS: Record<CashRegisterSummaryRow['status'], BadgeVariant> = {
  FREE: 'success',
  IN_USE: 'info',
  PLAN_BLOCKED: 'warning',
};

/** The store modes, in the order the settings panel shows them (requirements §2). */
export const CASH_REGISTER_MODE_ORDER: readonly CashRegisterMode[] = ['DISABLED', 'OPTIONAL', 'REQUIRED'];

/** Badge variant of each store mode, for whoever sees the screen without the settings panel. */
export const CASH_REGISTER_MODE_BADGE_VARIANTS: Record<CashRegisterMode, BadgeVariant> = {
  DISABLED: 'muted',
  OPTIONAL: 'info',
  REQUIRED: 'primary',
};

/** Grid template shared by the shift history header, its rows and its skeleton (stage 13). */
export const CASH_SHIFT_HISTORY_ROW_GRID_CLASSNAME =
  'md:grid-cols-[2fr_1fr_1fr_88px] xl:grid-cols-[2fr_1.2fr_1fr_1fr_1fr_88px]';

/** Placeholder rows of the shift history while it loads. */
export const CASH_SHIFT_HISTORY_SKELETON_ROWS = 5;

/**
 * Column grid of the balance's differences table (stage 17): the shift group,
 * then the difference at the close, the later adjustments and the explained
 * difference. Below md only the first column shows.
 */
export const BALANCE_DIFFERENCES_ROW_GRID_CLASSNAME = 'md:grid-cols-[2fr_1fr_1fr_1fr]';

/** Sort options of the cash-registers list; `CREATED` keeps the server's order (oldest register first). */
export const CASH_REGISTER_LIST_SORTS = {
  CREATED: 'created',
  NAME: 'name',
  OPEN_LONGEST: 'open-longest',
} as const;

export const CASH_REGISTER_LIST_DEFAULT_SORT = CASH_REGISTER_LIST_SORTS.CREATED;

/** The register statuses, in the order the status filter offers them. */
export const CASH_REGISTER_STATUS_ORDER: readonly CashRegisterSummaryRow['status'][] = ['FREE', 'IN_USE', 'PLAN_BLOCKED'];

/** Value of the "pending supplier payments" filter that keeps only the registers with one. */
export const CASH_REGISTER_LIST_PENDING_ONLY = 'with-pending';
