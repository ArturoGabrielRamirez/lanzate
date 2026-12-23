import {
  CASH_SHIFTS_CSV_COLUMNS,
  CASH_SHIFTS_CSV_FLAGS_SEPARATOR,
} from '@/features/cash-registers/constants/cash-shifts-export.constants';
import type { CashShiftHistoryRow } from '@/features/cash-registers/types/cash-registers.types';
import type { CashShiftsCsvTranslate } from '@/features/cash-registers/types/cash-shifts-csv.types';
import { buildCsv } from '@/features/global/utils/build-csv';
import { formatDisplayDateTime } from '@/features/global/utils/format-display-date';

const HISTORY = 'store.cashRegisters.history';

/** A plain number with a dot and two decimals (`-1234.50`); empty when there is none. */
function csvMoney(amount: number | null): string {
  return amount === null ? '' : amount.toFixed(2);
}

/**
 * The shift history as CSV: a header and one line per shift. Money is a plain number (the
 * spreadsheet formats it), dates are `dd/MM/yyyy HH:mm` in the store time zone, a figure that
 * does not exist (a shift closed without a count) is an empty cell. `t` resolves full keys.
 */
export function buildCashShiftsCsv(rows: CashShiftHistoryRow[], t: CashShiftsCsvTranslate): string {
  const header = CASH_SHIFTS_CSV_COLUMNS.map((column) => t(`${HISTORY}.export.columns.${column}`));
  const lines = rows.map((row) => {
    const flags = [
      row.isOpen ? t(`${HISTORY}.open`) : null,
      row.isConflict ? t(`${HISTORY}.conflict`) : null,
      row.hasCorrection ? t(`${HISTORY}.corrected`) : null,
      row.closeKind && row.closeKind !== 'COUNTED' ? t(`${HISTORY}.autoClosed`) : null,
    ].filter((flag): flag is string => flag !== null);

    return [
      row.id,
      row.closedAt ? formatDisplayDateTime(row.closedAt) : '',
      formatDisplayDateTime(row.openedAt),
      row.registerName,
      row.branchName,
      row.cashierName ?? t(`${HISTORY}.unknownCashier`),
      csvMoney(row.closingExpectedCash),
      csvMoney(row.difference.effectiveCountedCash),
      csvMoney(row.difference.closingDifference),
      csvMoney(row.difference.adjustmentsTotal),
      csvMoney(row.difference.explainedDifference),
      flags.join(CASH_SHIFTS_CSV_FLAGS_SEPARATOR),
    ];
  });
  return buildCsv(header, lines);
}
