import type { CashRegisterMode } from '@prisma/client';

const MODES: readonly CashRegisterMode[] = ['DISABLED', 'OPTIONAL', 'REQUIRED'];

/**
 * localStorage key of the last cash mode the POS saw for one store:
 * `pos:cashMode:<storeId>`. The mode belongs to the store, not to the person.
 *
 * While the shift loads the POS does not know the mode yet; remembering it
 * lets a store last seen in "Obligatorio" wait instead of showing the whole
 * sale screen for a few seconds and then swapping it for "Para vender, abrí
 * una caja" (stage 20 manual test). The device copy of the shift
 * (pos-cash-shift-device-storage) can't tell: it is removed when there is no
 * shift, which is exactly the blocked case.
 */
export function buildPosCashModeKey(storeId: string): string {
  return `pos:cashMode:${storeId}`;
}

/** The remembered mode, or null (nothing saved, an unknown value, storage unavailable). */
export function readRememberedPosCashMode(storeId: string | undefined): CashRegisterMode | null {
  if (!storeId) return null;
  try {
    const value = window.localStorage.getItem(buildPosCashModeKey(storeId));
    return MODES.find((mode) => mode === value) ?? null;
  } catch {
    return null;
  }
}

/** Remembers the mode the server answered; a storage failure (private mode, full) is ignored. */
export function rememberPosCashMode(storeId: string, mode: CashRegisterMode): void {
  try {
    window.localStorage.setItem(buildPosCashModeKey(storeId), mode);
  } catch {
    // Remembering is a convenience: without storage the POS shows the sale screen while it loads
  }
}
