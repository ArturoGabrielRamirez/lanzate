'use client';

import type {
  GetMyCashShiftResult,
  OpenableCashRegisterRow,
  PosCashShiftDeviceRecord,
  VisibleCashShiftSummary,
} from '@/features/cash-registers/types/cash-registers.types';

/**
 * POS Cash Shift Device Storage
 *
 * Stage 19 (spec §4.16, Horacio's decision 1): what the POS keeps on the
 * device so it can work without connection, in `localStorage` (same as
 * `pos:lastBranch:<userId>:<storeId>`):
 * - per store and user, the last shift the POS loaded (`getMyCashShiftAction`)
 *   and, when there is one, the device-local shift (opened without
 *   connection, or answered CONFLICT). The POS reads it when it starts and the
 *   first load fails; it is dropped when the shift closes.
 * - per store and branch, the last register list of the open-shift dialog,
 *   so a register can be picked without connection.
 * Every read and write swallows a storage failure: the POS works without it.
 */

const shiftKey = (userId: string, storeId: string) => `pos:cashShift:${userId}:${storeId}`;
const registersKey = (storeId: string, branchId: string) => `pos:openableRegisters:${storeId}:${branchId}`;

/** JSON turns the dates into strings: give the shift its `Date`s back. */
function reviveShift(shift: VisibleCashShiftSummary | null): VisibleCashShiftSummary | null {
  if (!shift) return null;
  return {
    ...shift,
    openedAt: new Date(shift.openedAt),
    movements: (shift.movements ?? []).map((movement) => ({
      ...movement,
      createdAt: new Date(movement.createdAt),
      voidedAt: movement.voidedAt ? new Date(movement.voidedAt) : null,
    })),
    pendingSupplierPayments: (shift.pendingSupplierPayments ?? []).map((payment) => ({
      ...payment,
      createdAt: new Date(payment.createdAt),
    })),
  };
}

export function readPosCashShiftDeviceRecord(userId: string | null, storeId: string): PosCashShiftDeviceRecord | null {
  if (!userId || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(shiftKey(userId, storeId));
    if (!raw) return null;
    const record = JSON.parse(raw) as PosCashShiftDeviceRecord;
    if (!record?.data?.settings) return null;
    return { savedAt: record.savedAt, data: { ...record.data, shift: reviveShift(record.data.shift) } };
  } catch {
    return null;
  }
}

export function writePosCashShiftDeviceRecord(userId: string | null, storeId: string, data: GetMyCashShiftResult): void {
  if (!userId || typeof window === 'undefined') return;
  try {
    const record: PosCashShiftDeviceRecord = { savedAt: new Date().toISOString(), data };
    window.localStorage.setItem(shiftKey(userId, storeId), JSON.stringify(record));
  } catch {
    // Storage full or blocked: the POS keeps working, only without the device copy
  }
}

export function removePosCashShiftDeviceRecord(userId: string | null, storeId: string): void {
  if (!userId || typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(shiftKey(userId, storeId));
  } catch {
    // Nothing to do: a stale copy is replaced by the next successful load
  }
}

export function readCachedOpenableRegisters(storeId: string, branchId: string): OpenableCashRegisterRow[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(registersKey(storeId, branchId));
    return raw ? (JSON.parse(raw) as OpenableCashRegisterRow[]) : null;
  } catch {
    return null;
  }
}

export function writeCachedOpenableRegisters(storeId: string, branchId: string, registers: OpenableCashRegisterRow[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(registersKey(storeId, branchId), JSON.stringify(registers));
  } catch {
    // Without the copy the dialog just cannot list registers offline
  }
}
