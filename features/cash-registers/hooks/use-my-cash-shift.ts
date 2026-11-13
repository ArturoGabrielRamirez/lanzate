'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { getMyCashShiftAction } from '@/features/cash-registers/actions/get-my-cash-shift.action';
import type {
  GetMyCashShiftResult,
  MyCashShiftStatus,
  UseMyCashShiftResult,
} from '@/features/cash-registers/types/cash-registers.types';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';

interface MyCashShiftState {
  /** The store this state belongs to: a state of another store is never shown. */
  storeId: string | null;
  status: MyCashShiftStatus;
  data: GetMyCashShiftResult | null;
}

const UNAVAILABLE: MyCashShiftState = { storeId: null, status: 'unavailable', data: null };

/**
 * Use My Cash Shift
 *
 * The POS's own open shift (`getMyCashShiftAction`, spec §4.4, §6.1):
 * - outside the release flag (`!isCashRegistersAvailable(storeId)`) it never
 *   calls the action and answers `unavailable` — the POS looks as today;
 * - the first load failing also answers `unavailable` (the mode is unknown; a
 *   "Sin cajas" store has no reason to see a cash error, and the server
 *   applies the mode anyway);
 * - a reload failing with a known mode other than `DISABLED` answers `error`
 *   and keeps the last answer, so an offline sale still queues with the shift
 *   it was made under; with a known `DISABLED` the failure is ignored.
 *
 * Mounted once by `PosCashShiftProvider`: the selectors that read it remount
 * between the blueprint bar and `PosHeader`, and must not refetch.
 */
export function useMyCashShift(storeId: string | undefined): UseMyCashShiftResult {
  const available = !!storeId && isCashRegistersAvailable(storeId);
  const [state, setState] = useState<MyCashShiftState>(UNAVAILABLE);
  // Answers that arrive after a newer request (or after a store change) are dropped
  const requestRef = useRef(0);

  // Answers the fresh result (null if it failed or a newer request superseded it)
  const load = useCallback(async (targetStoreId: string): Promise<GetMyCashShiftResult | null> => {
    const requestId = ++requestRef.current;
    let result: Awaited<ReturnType<typeof getMyCashShiftAction>> | null = null;
    try {
      result = await getMyCashShiftAction(targetStoreId);
    } catch {
      result = null;
    }
    if (requestId !== requestRef.current) return null;

    const payload = result && !result.hasError ? result.payload : null;
    setState((prev) => {
      if (payload) return { storeId: targetStoreId, status: 'ready', data: payload };

      const known = prev.storeId === targetStoreId ? prev.data : null;
      // First load failed: the mode is unknown, show nothing
      if (!known) return { storeId: targetStoreId, status: 'unavailable', data: null };
      // A known "Sin cajas" store shows nothing either
      if (known.settings.mode === 'DISABLED') return prev;
      return { storeId: targetStoreId, status: 'error', data: known };
    });
    return payload;
  }, []);

  useEffect(() => {
    if (!available || !storeId) {
      requestRef.current += 1;
      setState(UNAVAILABLE);
      return;
    }
    setState({ storeId, status: 'loading', data: null });
    void load(storeId);
  }, [available, storeId, load]);

  const refresh = useCallback(async (): Promise<GetMyCashShiftResult | null> => {
    if (!available || !storeId) return null;
    return load(storeId);
  }, [available, storeId, load]);

  // A state left from another store (one render, before the effect resets it) is never shown
  if (!available || state.storeId !== storeId) {
    return { status: available ? 'loading' : 'unavailable', data: null, refresh };
  }
  return { status: state.status, data: state.data, refresh };
}
