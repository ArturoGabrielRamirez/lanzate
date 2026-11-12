import type { CashRegisterSummaryRow } from '@/features/cash-registers/types/cash-registers.types';
import type { BadgeVariant } from '@/features/global/types/badge.types';

import type { CashRegisterMode } from '@prisma/client';

/** Grid template shared by the cash-registers table header, its rows and its skeleton. */
export const CASH_REGISTER_ROW_GRID_CLASSNAME =
  'md:grid-cols-[2fr_1fr_1fr_152px] xl:grid-cols-[2fr_1fr_1fr_1.5fr_152px]';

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
