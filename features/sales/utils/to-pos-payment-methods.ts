import type { PosPaymentMethodRow } from '@/features/sales/types/checkout-form.types';
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types';

export type { PosPaymentMethodRow };

/** Strips internalNote from each row before passing data to the POS checkout. */
export function toPosPaymentMethods(rows: BranchPaymentMethodRow[]): PosPaymentMethodRow[] {
    return rows.map(({ internalNote: _internalNote, ...rest }) => rest);
}
