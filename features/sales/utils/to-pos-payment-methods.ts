/**
 * POS Payment Methods Mapper
 *
 * Strips internalNote from BranchPaymentMethodRow before passing to the POS checkout.
 * internalNote is internal to settings/order detail and must never reach the POS payload.
 */
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types';

/** POS-safe variant of BranchPaymentMethodRow — excludes internalNote. */
export type PosPaymentMethodRow = Omit<BranchPaymentMethodRow, 'internalNote'>;

/** Strips internalNote from each row before passing data to the POS checkout. */
export function toPosPaymentMethods(rows: BranchPaymentMethodRow[]): PosPaymentMethodRow[] {
    return rows.map(({ internalNote: _internalNote, ...rest }) => rest);
}
