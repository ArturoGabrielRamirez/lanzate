import type { BranchCashBlockerItem } from '@/features/stores/types/branch';

/** Cash blockers the delete-branch dialog lists, in display order. */
export const BRANCH_CASH_BLOCKER_ITEMS: ReadonlyArray<BranchCashBlockerItem> = [
    { key: 'hasOpenShifts', messageKey: 'cashBlockerOpenShifts' },
    { key: 'hasCashInRegisters', messageKey: 'cashBlockerCash' },
    { key: 'hasPendingSupplierPayments', messageKey: 'cashBlockerSupplierPayments' },
];
