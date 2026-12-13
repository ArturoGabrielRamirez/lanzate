'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { getMyCashShiftAction } from '@/features/cash-registers/actions/get-my-cash-shift.action';
import type {
  GetMyCashShiftResult,
  MyCashShiftStatus,
  UseMyCashShiftOptions,
  UseMyCashShiftResult,
  VisibleCashShiftSummary,
} from '@/features/cash-registers/types/cash-registers.types';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import {
  readPosCashShiftDeviceRecord,
  writePosCashShiftDeviceRecord,
} from '@/features/cash-registers/utils/pos-cash-shift-device-storage';
import { listQueuedCashShiftCloseKeys } from '@/features/cash-registers/utils/queue-offline-cash-shift-operation';
import { getQueueOwnerId } from '@/features/sales/utils/get-queue-owner-id';

/** The device-local shift kept for this store and user, if any (stage 19). */
export function readLocalShift(userId: string | null, storeId: string): VisibleCashShiftSummary | null {
  const shift = readPosCashShiftDeviceRecord(userId, storeId)?.data.shift ?? null;
  return shift?.clientReferenceId ? shift : null;
}

/**
 * What the POS shows after a successful load, and what it keeps on the device
 * (stage 19, Horacio's decision 1): a device-local shift wins over the
 * server's answer until it is dropped; the answer is kept on the device, with or
 * without a shift (row 28: without one it still tells the mode, so "Abrir caja" shows on a cold offline start).
 *
 * Stage 19 correction (minor 2): a shift whose close is still in the device
 * queue (`queuedCloseKeys`, `id:<shiftId>` / `ref:<clientReferenceId>`) is
 * not shown, neither the server's (it answers it open until the close
 * arrives) nor a device-local one.
 *
 * Stage 19 correction (review 2, finding 1): a device-local shift the server
 * says is already closed (`localShiftClosed`, answered for `askedReference`)
 * is dropped too — a supervisor closed it from the cash-registers screen, or
 * the automatic close did — and `droppedClosedLocal` tells the caller.
 */
function mergeWithDevice(
  userId: string | null,
  storeId: string,
  payload: GetMyCashShiftResult,
  queuedCloseKeys: ReadonlySet<string>,
  askedReference: string | null,
): { merged: GetMyCashShiftResult; droppedClosedLocal: boolean } {
  const { localShiftClosed, ...answer } = payload;
  const stored = answer.settings.mode === 'DISABLED' ? null : readLocalShift(userId, storeId);
  const closedOnServer = !!localShiftClosed && !!stored?.clientReferenceId && stored.clientReferenceId === askedReference;
  const queued = !!stored?.clientReferenceId && queuedCloseKeys.has(`ref:${stored.clientReferenceId}`);
  const local = closedOnServer || queued ? null : stored;
  const server = answer.shift && queuedCloseKeys.has(`id:${answer.shift.shiftId}`) ? null : answer.shift;
  const merged = local ? { ...answer, shift: local } : { ...answer, shift: server };
  // Kept with no shift too (row 28): a POS that starts cold without connection still knows the mode of the store and
  // can offer "Abrir caja"; the copy only goes away on sign-out (every `pos:*` key does)
  writePosCashShiftDeviceRecord(userId, storeId, merged);
  return { merged, droppedClosedLocal: closedOnServer };
}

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
 * - stage 19 (spec §4.16, Horacio's decision 1): every successful load is
 *   kept on the device per store and user (`pos-cash-shift-device-storage`),
 *   and a first load that fails uses that copy (`error`, with the data) — a
 *   POS that starts without connection still queues its sales with the shift.
 *   The copy is also kept when the POS has no shift. A device-local shift
 *   (`setLocalShift`: opened without connection, or answered CONFLICT) wins
 *   over the server's answer until it is dropped. A shift whose close is
 *   still in the queue is not shown (`mergeWithDevice`).
 * - stage 19 correction (review 2, finding 1): with connection, every load
 *   sends the device-local shift's `clientReferenceId`; if the server says
 *   it is already closed, the POS drops it and calls `onLocalShiftClosed`
 *   (the provider tells the cashier to open a register).
 *
 * Mounted once by `PosCashShiftProvider`: the context bar that reads it remounts
 * between the blueprint sheet and full screen, and must not refetch.
 */
export function useMyCashShift(storeId: string | undefined, options?: UseMyCashShiftOptions): UseMyCashShiftResult {
  const available = !!storeId && isCashRegistersAvailable(storeId);
  const [state, setState] = useState<MyCashShiftState>(UNAVAILABLE);
  // Review 2, finding 1: the latest callback, read when a load drops a closed local shift
  const onLocalShiftClosedRef = useRef(options?.onLocalShiftClosed);
  useEffect(() => {
    onLocalShiftClosedRef.current = options?.onLocalShiftClosed;
  });
  // Supabase user of the session (read offline too): the key of the device copy
  const ownerIdRef = useRef<string | null>(null);
  // Answers that arrive after a newer request (or after a store change) are dropped
  const requestRef = useRef(0);

  // The startup's answer (fast-load spec 6.1), read by the effect below; kept in a ref so its identity is not a dependency
  const seed = options?.seed;
  const seedRef = useRef(seed);
  useEffect(() => {
    seedRef.current = seed;
  });
  // The store whose seed was already used: a seed is used once per store
  const appliedSeedStoreRef = useRef<string | null>(null);
  const seedKey = seed === undefined ? 'none' : seed === 'pending' ? 'pending' : seed.storeId;

  // Settles the state from an answer (null if it failed): the same path for a fetched answer and a seed
  const settle = useCallback(async (
    requestId: number,
    ownerId: string | null,
    targetStoreId: string,
    fetched: GetMyCashShiftResult | null,
    askedReference: string | null,
  ): Promise<GetMyCashShiftResult | null> => {
    // Stage 19 correction (minor 2): the closes still waiting in the queue
    const queuedCloseKeys = fetched ? await listQueuedCashShiftCloseKeys(ownerId, targetStoreId) : new Set<string>();
    if (requestId !== requestRef.current) return null;
    ownerIdRef.current = ownerId;

    const outcome = fetched ? mergeWithDevice(ownerId, targetStoreId, fetched, queuedCloseKeys, askedReference) : null;
    const payload = outcome?.merged ?? null;
    if (outcome?.droppedClosedLocal) onLocalShiftClosedRef.current?.();
    // Stage 19: the copy kept on the device, for a POS that starts without connection
    const stored = payload ? null : readPosCashShiftDeviceRecord(ownerId, targetStoreId)?.data ?? null;
    setState((prev) => {
      if (payload) return { storeId: targetStoreId, status: 'ready', data: payload };

      const known = prev.storeId === targetStoreId ? prev.data : null;
      if (!known) {
        // First load failed: with the copy kept on the device (stage 19) the
        // POS goes on with it; without one the mode is unknown, show nothing
        if (stored && stored.settings.mode !== 'DISABLED') return { storeId: targetStoreId, status: 'error', data: stored };
        return { storeId: targetStoreId, status: 'unavailable', data: null };
      }
      // A known "Sin cajas" store shows nothing either
      if (known.settings.mode === 'DISABLED') return prev;
      return { storeId: targetStoreId, status: 'error', data: known };
    });
    return payload;
  }, []);

  // Answers the fresh result (null if it failed or a newer request superseded it)
  const load = useCallback(async (targetStoreId: string): Promise<GetMyCashShiftResult | null> => {
    const requestId = ++requestRef.current;
    const ownerId = await getQueueOwnerId();
    // Review 2, finding 1: the server confirms whether the device-local shift is still open
    const askedReference = readLocalShift(ownerId, targetStoreId)?.clientReferenceId ?? null;
    let result: Awaited<ReturnType<typeof getMyCashShiftAction>> | null = null;
    try {
      result = askedReference
        ? await getMyCashShiftAction(targetStoreId, askedReference)
        : await getMyCashShiftAction(targetStoreId);
    } catch {
      result = null;
    }
    const fetched = result && !result.hasError ? result.payload : null;
    return settle(requestId, ownerId, targetStoreId, fetched, askedReference);
  }, [settle]);

  // Starts from the startup's answer (fast-load spec 6.1): no request of its own, the rest as `load`
  const loadFromSeed = useCallback(async (
    targetStoreId: string,
    result: GetMyCashShiftResult | null,
    askedReference: string | null,
  ): Promise<void> => {
    const requestId = ++requestRef.current;
    const ownerId = await getQueueOwnerId();
    await settle(requestId, ownerId, targetStoreId, result, askedReference);
  }, [settle]);

  useEffect(() => {
    if (!available || !storeId) {
      requestRef.current += 1;
      appliedSeedStoreRef.current = null;
      setState(UNAVAILABLE);
      return;
    }
    const currentSeed = seedRef.current;
    // No startup involved (tests, other callers): the request of always
    if (currentSeed === undefined) {
      setState({ storeId, status: 'loading', data: null });
      void load(storeId);
      return;
    }
    // The startup's answer for this store has not arrived (or is for another store): wait, ask nothing
    if (currentSeed === 'pending' || currentSeed.storeId !== storeId) {
      requestRef.current += 1;
      appliedSeedStoreRef.current = null;
      setState({ storeId, status: 'loading', data: null });
      return;
    }
    // A seed is used once per store; a later re-run of the effect keeps what the hook already has
    if (appliedSeedStoreRef.current === storeId) return;
    appliedSeedStoreRef.current = storeId;
    setState({ storeId, status: 'loading', data: null });
    void loadFromSeed(storeId, currentSeed.result, currentSeed.askedReference);
  }, [available, storeId, load, loadFromSeed, seedKey]);

  const refresh = useCallback(async (): Promise<GetMyCashShiftResult | null> => {
    if (!available || !storeId) return null;
    return load(storeId);
  }, [available, storeId, load]);

  // Stage 19: a device-local shift goes in place of the known one (or drops with null)
  const setLocalShift = useCallback((shift: VisibleCashShiftSummary | null) => {
    if (!storeId) return;
    setState((prev) => {
      if (prev.storeId !== storeId || !prev.data) return prev;
      const data = { ...prev.data, shift };
      writePosCashShiftDeviceRecord(ownerIdRef.current, storeId, data);
      return { ...prev, data };
    });
  }, [storeId]);

  // A state left from another store (one render, before the effect resets it) is never shown
  if (!available || state.storeId !== storeId) {
    return { status: available ? 'loading' : 'unavailable', data: null, refresh, setLocalShift };
  }
  return { status: state.status, data: state.data, refresh, setLocalShift };
}
