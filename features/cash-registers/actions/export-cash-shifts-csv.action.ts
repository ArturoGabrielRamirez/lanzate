'use server';

import { getTranslations } from 'next-intl/server';

import { requireAuth } from '@/features/auth/utils';
import { CASH_SHIFTS_CSV_FILENAME_PREFIX } from '@/features/cash-registers/constants/cash-shifts-export.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { listCashShiftsSchema } from '@/features/cash-registers/schemas/list-cash-shifts.schema';
import { listCashShiftsService } from '@/features/cash-registers/services/list-cash-shifts.service';
import type { CashShiftHistoryRow, ListCashShiftsFilters } from '@/features/cash-registers/types/cash-registers.types';
import { buildCashShiftsCsv } from '@/features/cash-registers/utils/build-cash-shifts-csv';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import { EXPORT_MAX_ROWS, EXPORT_PAGE_SIZE } from '@/features/global/constants/export.constants';
import type { ExportCsvResult } from '@/features/global/types/export-csv-button.types';
import { formatDateInTimeZone } from '@/features/global/utils/time-zone';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Export Cash Shifts CSV Action
 *
 * The shift history as a CSV file with the filters the list has on screen. Same rules as
 * `listCashShiftsAction`: `can_supervise_cash_registers` (the owner always passes) and the
 * release flag; anyone else gets `{ error }`. It reads the rows in pages of `EXPORT_PAGE_SIZE`
 * through the same service; when the filters match more than `EXPORT_MAX_ROWS` it answers an
 * error asking to narrow them instead of writing a partial file.
 */
export async function exportCashShiftsCsvAction(storeId: string, filters: ListCashShiftsFilters): Promise<ExportCsvResult> {
  const t = await getTranslations();
  try {
    const { dbUser } = await requireAuth(CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED);
    const validated = await listCashShiftsSchema.validate({ ...filters, storeId, page: 1, pageSize: EXPORT_PAGE_SIZE }, { abortEarly: false, stripUnknown: true });

    await requireStoreAccessForAction(validated.storeId, dbUser.id, 'can_supervise_cash_registers');
    if (!isCashRegistersAvailable(validated.storeId)) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE);

    const rows: CashShiftHistoryRow[] = [];
    for (let page = 1; ; page++) {
      const result = await listCashShiftsService({ ...validated, page, pageSize: EXPORT_PAGE_SIZE });
      if (result.total > EXPORT_MAX_ROWS) {
        return { error: t('store.cashRegisters.history.export.tooMany', { max: EXPORT_MAX_ROWS }) };
      }
      rows.push(...result.rows);
      if (result.rows.length === 0 || rows.length >= result.total) break;
    }

    return {
      filename: `${CASH_SHIFTS_CSV_FILENAME_PREFIX}-${formatDateInTimeZone(new Date())}.csv`,
      csv: buildCashShiftsCsv(rows, (key) => t(key)),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : null;
    return { error: translateMessageKey(message, (key, values) => t(key, values), t('global.errors.unexpected')) };
  }
}
