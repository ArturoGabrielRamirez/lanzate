'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { useTranslations } from 'next-intl';
import { useEffect, useState, useTransition } from 'react';
import { useForm, useWatch, type FieldPath, type Resolver } from 'react-hook-form';
import { toast } from 'sonner';

import { closeCashShiftAction } from '@/features/cash-registers/actions/close-cash-shift.action';
import { revealCashShiftCloseAction } from '@/features/cash-registers/actions/reveal-cash-shift-close.action';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { useCloseCashShiftSource } from '@/features/cash-registers/hooks/use-close-cash-shift-source';
import { closeCashShiftFormSchema } from '@/features/cash-registers/schemas/close-cash-shift.schema';
import type {
  CloseCashShiftDeclaredFormLine,
  OfflineCashShiftCloseOperation,
  CloseCashShiftFormValues,
  CloseCashShiftResult,
  CloseCashShiftSnapshot,
  CloseCashShiftStep,
  ShiftPaidMethod,
  UseCloseCashShiftOptions,
  UseCloseCashShiftResult,
} from '@/features/cash-registers/types/cash-registers.types';
import {
  hasQueuedItemsOfCashShift,
  isBrowserOffline,
  queueOfflineCashShiftOperation,
} from '@/features/cash-registers/utils/queue-offline-cash-shift-operation';
import { requiresCloseReason } from '@/features/cash-registers/utils/requires-close-reason';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';

const round2 = (value: number) => Math.round(value * 100) / 100;

/** Answers that mean the shift is not open anymore: nothing left to close here. */
const SHIFT_GONE_ERRORS: string[] = [
  CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN,
  CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_FOUND,
];

/** Verified and unverified Mercado Pago share method and `customKey`: `mpVerified` tells them apart. */
const lineKey = (line: { method: string; customKey: string | null; mpVerified: boolean }) =>
  `${line.method}:${line.customKey ?? ''}:${line.mpVerified ? 'verified' : ''}`;

/**
 * The non-cash methods of the shift, keeping whatever was already typed for
 * each. A blind cashier's methods come without `expected` (`paidMethods`), so
 * their lines carry `expected: null`.
 */
function buildDeclaredLines(
  methods: (ShiftPaidMethod & { expected?: number })[] | undefined,
  previous: CloseCashShiftDeclaredFormLine[],
): CloseCashShiftDeclaredFormLine[] {
  const typed = new Map(previous.map((line) => [lineKey(line), line.amount]));
  return (methods ?? []).map((method) => ({
    method: method.method,
    customKey: method.customKey,
    methodLabel: method.methodLabel,
    mpVerified: method.mpVerified,
    expected: method.expected ?? null,
    amount: typed.get(lineKey(method)) ?? null,
  }));
}

/**
 * Use Close Cash Shift
 *
 * The steps of closing a shift (spec §4.5, §6.1) — the POS's own, or someone
 * else's from the cash-registers screen (stage 13, `useCloseCashShiftSource`):
 * 1. checklist ("¿Registraste todos los pagos y gastos?");
 * 2. count: the cash and, optionally, each other method;
 * 3. result: expected, counted, difference, and a reason past the tolerance;
 * 4. withdrawal and what stays in the register;
 * 5. done.
 *
 * Q1: whoever is not under a blind close — the owner and supervisors always,
 * also in their own shift — sees the expected live from step 2 and the
 * reveal action is never called. A blind cashier counts without it; going
 * to step 3 calls `revealCashShiftCloseAction` (the first count is the one the
 * server keeps; calling it again only reads the current expected, so a
 * movement recorded after going back is counted).
 */
export function useCloseCashShift({ onShiftGone, storeId }: UseCloseCashShiftOptions): UseCloseCashShiftResult {
  const t = useTranslations();
  const { data, refresh, isPos, setLocalShift } = useCloseCashShiftSource();
  const shift = data?.shift ?? null;
  const [isPending, startTransition] = useTransition();
  const [step, setStep] = useState<CloseCashShiftStep>('checklist');
  const [revealedExpected, setRevealedExpected] = useState<number | null>(null);
  // The server said a reason is needed (the expected moved since the screen read it)
  const [serverRequiresReason, setServerRequiresReason] = useState(false);
  const [result, setResult] = useState<CloseCashShiftResult | null>(null);
  // Stage 19: without connection (or a device-local shift) the close skips the reveal and is queued
  const [offlineClose, setOfflineClose] = useState(false);
  const [queuedOffline, setQueuedOffline] = useState(false);
  // Stage 19 correction: queued with connection, behind the shift's own queued sales and movements
  const [queuedBehindPending, setQueuedBehindPending] = useState(false);

  // What is being closed stays on screen after the close (the shift goes away on refresh)
  const [snapshot] = useState<CloseCashShiftSnapshot | null>(() =>
    shift
      ? {
          shiftId: shift.shiftId,
          registerName: shift.register.name,
          branchName: shift.branch.name,
          clientReferenceId: shift.clientReferenceId,
        }
      : null,
  );
  // Only the POS uploads the queue: a close from the cash-registers screen never goes offline
  const canQueue = !!isPos && !!storeId;

  const seesExpectedLive = !!data && (!data.settings.blindClose || data.isSupervisor);
  const closeTolerance = data?.settings.closeTolerance ?? 0;
  // Blind cashier: the methods without amounts (`paidMethods`), never the per-method expected
  const otherMethods = seesExpectedLive ? shift?.expected?.otherMethods : shift?.paidMethods;

  const methods = useForm<CloseCashShiftFormValues>({
    // The schema's output has `countedCash: number`; the field holds null while empty.
    resolver: yupResolver(closeCashShiftFormSchema) as unknown as Resolver<CloseCashShiftFormValues>,
    defaultValues: {
      countedCash: null,
      declared: buildDeclaredLines(otherMethods, []),
      differenceReason: '',
      withdrawal: 0,
    },
  });
  const { getValues, setValue, setError, trigger, subscribe, getFieldState } = methods;

  // The steps validate with `trigger`, never `handleSubmit`, so RHF never
  // re-validates on change by itself: a field with an error re-checks itself
  // when its value changes. Otherwise the error (also one the server set)
  // stayed on screen after correcting the value until the next press.
  useEffect(
    () =>
      subscribe({
        formState: { values: true },
        callback: ({ name, type }) => {
          if (type !== 'change' || !name) return;
          const field = name as FieldPath<CloseCashShiftFormValues>;
          if (getFieldState(field).error) void trigger(field);
        },
      }),
    [subscribe, getFieldState, trigger],
  );

  // The freshest expected and movements when the dialog opens
  useEffect(() => {
    void refresh();
  }, [refresh]);

  // A reload can bring methods the dialog did not know (a sale in the meantime)
  useEffect(() => {
    if (step !== 'checklist' && step !== 'count') return;
    setValue('declared', buildDeclaredLines(otherMethods, getValues('declared')));
  }, [otherMethods, step, getValues, setValue]);

  const countedCash = useWatch({ control: methods.control, name: 'countedCash' });

  const expectedCash = seesExpectedLive ? (shift?.expected?.cash ?? null) : revealedExpected;
  const difference =
    expectedCash === null || countedCash == null || Number.isNaN(countedCash) ? null : round2(countedCash - expectedCash);
  const reasonRequired = serverRequiresReason || (difference !== null && requiresCloseReason(difference, closeTolerance));

  function showError(message: string, messageValues?: Parameters<typeof translateMessageKey>[3]) {
    toast.error(translateMessageKey(message, t, t('global.errors.unexpected'), messageValues));
  }

  /** Stage 19: from here the close goes without connection (no reveal, no expected): straight to the withdrawal. */
  function switchToOfflineClose() {
    setOfflineClose(true);
    setServerRequiresReason(false);
    setStep('withdrawal');
  }

  /**
   * Stage 19 correction (review 1, finding 1): a server shift with sales or
   * movements still in the device queue closes through the queue too, even
   * online, so the sync uploads the close after them and it counts them.
   */
  async function mustQueueBehindPending(): Promise<boolean> {
    if (!canQueue || !snapshot || snapshot.clientReferenceId) return false;
    const pending = await hasQueuedItemsOfCashShift(snapshot.shiftId);
    if (pending) setQueuedBehindPending(true);
    return pending;
  }

  /** Blind cashier: count → server answers the expected (and stores the first count). */
  async function reveal(): Promise<boolean> {
    if (!snapshot) return false;
    let response: Awaited<ReturnType<typeof revealCashShiftCloseAction>>;
    try {
      response = await revealCashShiftCloseAction({ shiftId: snapshot.shiftId, countedCash: getValues('countedCash') });
    } catch {
      // No server answer: in the POS the close goes on without connection
      if (canQueue) switchToOfflineClose();
      else showError('global.errors.unexpected');
      return false;
    }
    if (response.hasError || !response.payload) {
      showError(response.message, response.messageValues);
      if (SHIFT_GONE_ERRORS.includes(response.message)) {
        void refresh();
        onShiftGone();
      }
      return false;
    }
    setRevealedExpected(response.payload.expectedCash);
    return true;
  }

  function goToResult() {
    startTransition(async () => {
      if (!(await trigger(['countedCash', 'declared']))) return;
      // A device-local shift, no connection, or the shift's sales and movements
      // still in the queue: nothing to reveal, the close is queued
      if (canQueue && (!!snapshot?.clientReferenceId || isBrowserOffline() || (await mustQueueBehindPending()))) {
        switchToOfflineClose();
        return;
      }
      if (!seesExpectedLive && !(await reveal())) return;
      // A new count against a freshly read expected: the screen decides again
      setServerRequiresReason(false);
      setStep('result');
    });
  }

  function goToWithdrawal() {
    startTransition(async () => {
      if (!(await trigger('differenceReason'))) return;
      if (reasonRequired && !getValues('differenceReason').trim()) {
        setError('differenceReason', { message: CASH_REGISTERS_ERROR_MESSAGES.CLOSE_REASON_REQUIRED });
        return;
      }
      setStep('withdrawal');
    });
  }

  /**
   * Stage 19 (spec §4.16): the close waits in the POS queue (after the
   * shift's own sales and movements) and the shift leaves the device. The
   * server computes the expected when it arrives; past the tolerance the
   * owner is alerted, as with any close.
   */
  async function queueClose(values: CloseCashShiftFormValues): Promise<void> {
    if (!snapshot || !storeId) return;
    const operation: OfflineCashShiftCloseOperation = {
      kind: 'close',
      storeId,
      shift: {
        shiftId: snapshot.clientReferenceId ? null : snapshot.shiftId,
        clientReferenceId: snapshot.clientReferenceId ?? null,
      },
      countedCash: values.countedCash ?? 0,
      declared: values.declared
        .filter((line) => !line.mpVerified && line.amount != null)
        .map((line) => ({ method: line.method, customKey: line.customKey ?? undefined, amount: line.amount ?? 0 })),
      differenceReason: values.differenceReason.trim() || undefined,
      withdrawal: values.withdrawal ?? 0,
      occurredAt: new Date().toISOString(),
    };
    if (!(await queueOfflineCashShiftOperation(operation))) {
      showError('store.cashRegisters.offline.queueFailed');
      return;
    }
    setLocalShift?.(null);
    setQueuedOffline(true);
    setStep('done');
  }

  function submitClose() {
    if (!snapshot) return;
    startTransition(async () => {
      if (!(await trigger('withdrawal'))) return;
      const values = getValues();
      const reason = values.differenceReason.trim();

      if (canQueue && (offlineClose || isBrowserOffline() || (await mustQueueBehindPending()))) {
        await queueClose(values);
        return;
      }

      let response: Awaited<ReturnType<typeof closeCashShiftAction>>;
      try {
        response = await closeCashShiftAction({
          shiftId: snapshot.shiftId,
          countedCash: values.countedCash,
          // Verified Mercado Pago is never declared; an empty amount is "not declared"
          declared: values.declared
            .filter((line) => !line.mpVerified && line.amount != null)
            .map((line) => ({ method: line.method, customKey: line.customKey ?? undefined, amount: line.amount })),
          differenceReason: reasonRequired && reason ? reason : undefined,
          withdrawal: values.withdrawal ?? 0,
        });
      } catch {
        // No server answer: in the POS the close is queued (a close that did go
        // through is found closed when the queued one arrives, and nothing changes)
        if (canQueue) await queueClose(values);
        else showError('global.errors.unexpected');
        return;
      }

      if (response.hasError || !response.payload) {
        showError(response.message, response.messageValues);
        if (SHIFT_GONE_ERRORS.includes(response.message)) {
          void refresh();
          onShiftGone();
          return;
        }
        if (response.message === CASH_REGISTERS_ERROR_MESSAGES.CLOSE_REASON_REQUIRED) {
          // The expected moved since the screen read it: read it again and ask for the reason
          setServerRequiresReason(true);
          if (seesExpectedLive) await refresh();
          else await reveal();
          setStep('result');
          setError('differenceReason', { message: CASH_REGISTERS_ERROR_MESSAGES.CLOSE_REASON_REQUIRED });
          return;
        }
        if (response.message === CASH_REGISTERS_ERROR_MESSAGES.REVEAL_REQUIRED) {
          // `seesExpectedLive` may be stale (supervision taken away, blind close
          // turned on): reload so the next "Siguiente" reveals
          await refresh();
          setStep('count');
          return;
        }
        if (response.message === CASH_REGISTERS_ERROR_MESSAGES.WITHDRAWAL_EXCEEDS_COUNT) {
          setError('withdrawal', { message: response.message });
        }
        return;
      }

      setResult(response.payload);
      setStep('done');
      // The bar goes back to "Sin turno"; the dialog keeps its snapshot
      void refresh();
    });
  }

  return {
    methods,
    step,
    setStep,
    snapshot,
    seesExpectedLive,
    expectedCash,
    difference,
    reasonRequired,
    closeTolerance,
    result,
    offlineClose,
    queuedOffline,
    queuedBehindPending,
    isPending,
    goToResult,
    goToWithdrawal,
    submitClose,
  };
}
