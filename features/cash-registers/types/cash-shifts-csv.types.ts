import type { CASH_SHIFTS_CSV_COLUMNS } from '@/features/cash-registers/constants/cash-shifts-export.constants';

export type CashShiftsCsvColumn = (typeof CASH_SHIFTS_CSV_COLUMNS)[number];

/** Translates a key of the shift history export (`store.cashRegisters.history`), like the `t` of `getTranslations`. */
export type CashShiftsCsvTranslate = (key: string) => string;
