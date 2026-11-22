'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, useTransition } from 'react';
import { FormProvider, useForm, useWatch, type Resolver } from 'react-hook-form';
import { toast } from 'sonner';

import { listOpenableRegistersAction } from '@/features/cash-registers/actions/list-openable-registers.action';
import { openCashShiftAction } from '@/features/cash-registers/actions/open-cash-shift.action';
import { CASH_AMOUNT_MAX } from '@/features/cash-registers/constants/cash-registers.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { usePosCashShift } from '@/features/cash-registers/hooks/use-pos-cash-shift';
import { openCashShiftFormSchema } from '@/features/cash-registers/schemas/open-cash-shift.schema';
import type {
  OfflineCashShiftOpenOperation,
  OpenableCashRegisterRow,
  OpenCashShiftDialogProps,
  OpenCashShiftFormValues,
  QueuedCashShiftCloseState,
  VisibleCashShiftSummary,
} from '@/features/cash-registers/types/cash-registers.types';
import {
  readCachedOpenableRegisters,
  writeCachedOpenableRegisters,
} from '@/features/cash-registers/utils/pos-cash-shift-device-storage';
import {
  getQueuedCashShiftCloseState,
  isBrowserOffline,
  queueOfflineCashShiftOperation,
} from '@/features/cash-registers/utils/queue-offline-cash-shift-operation';
import { Button } from '@/features/global/components/button/button';
import { CancelButton } from '@/features/global/components/button/cancel-button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { InputField } from '@/features/global/components/form/input-field';
import { NumberField } from '@/features/global/components/form/number-field';
import { SelectField } from '@/features/global/components/form/select-field';
import { Spinner } from '@/features/global/components/spinner/spinner';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { OFFLINE_QUEUE_CHANGED_EVENT, POS_CASH_SHIFT_OPERATION_SYNCED_EVENT } from '@/features/sales/constants/offline-queue';
import { getQueueOwnerId } from '@/features/sales/utils/get-queue-owner-id';

/** Server answers that mean the register list on screen is stale: reload it. */
const RELOAD_REGISTERS_ERRORS: string[] = [
  CASH_REGISTERS_ERROR_MESSAGES.REGISTER_IN_USE,
  CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE,
  CASH_REGISTERS_ERROR_MESSAGES.OPENING_REASON_REQUIRED,
];

/** How often the dialog looks at the queue again while a previous close is still in it. */
const QUEUED_CLOSE_RECHECK_MS = 3_000;

type RegistersState =
  | { kind: 'loading' }
  | { kind: 'error' }
  /** `offline`: the list kept on the device (stage 19), the server could not be asked. */
  | { kind: 'ready'; registers: OpenableCashRegisterRow[]; offline?: boolean };

/** `counted − expected`, rounded to cents; 0 while nothing is typed. */
function openingDifference(counted: number | null | undefined, expected: number): number {
  if (counted == null || Number.isNaN(counted)) return 0;
  return Math.round((counted - expected) * 100) / 100;
}

/**
 * Open Cash Shift Dialog
 *
 * Opens a shift from the POS (spec §4.3, §6.1): branch (the POS's current one
 * preselected), register (only the free ones can be picked; the ones in use
 * or blocked by the plan are listed apart with why), "En el cierre anterior
 * quedaron $X", "Contaste", and a required reason when the count differs.
 *
 * Mounted only while open. The expected cash is what the screen read; the
 * server compares again with the real one under the register's lock, and a
 * stale list gets reloaded on its answer.
 *
 * Stage 19 (spec §4.16): without connection (the browser says so, or the
 * opening gets no answer) the register list comes from the copy kept on the
 * device, the opening goes to the POS queue with its `clientReferenceId`
 * (the online call sends the same one, so a lost answer is not recorded
 * twice), and the POS goes on with a device-local shift until the queue
 * uploads it.
 *
 * Stage 19 correction (review 2, finding 3): while this user's previous close
 * is still in the queue, the server still has that shift open. Uploading
 * (`pending`): online, the dialog says so and waits for it (an opening now
 * would get "ya tenés un turno abierto", with the shift hidden); offline,
 * the opening is queued and the sync uploads it after the close. In review:
 * the opening waits until the cashier retries or removes that close (else
 * it would be recorded as a false clash). The register list reloads once
 * the close is gone.
 */
export function OpenCashShiftDialog({
  storeId,
  branches,
  branchesStatus,
  onRetryBranches,
  defaultBranchId,
  onOpenChange,
  onOpened,
}: OpenCashShiftDialogProps) {
  const t = useTranslations();
  const tDialog = useTranslations('store.cashRegisters.openShiftDialog');
  const { refresh, setLocalShift } = usePosCashShift();
  const [isPending, startTransition] = useTransition();
  const [registersState, setRegistersState] = useState<RegistersState>({ kind: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);
  // Review 2, finding 3: this user's previous close still in the queue
  const [queuedClose, setQueuedClose] = useState<QueuedCashShiftCloseState>('none');
  const [queuedCloseCheck, setQueuedCloseCheck] = useState(0);
  const queuedCloseRef = useRef<QueuedCashShiftCloseState>('none');

  const initialBranchId =
    (defaultBranchId && branches.some((b) => b.id === defaultBranchId) ? defaultBranchId : branches[0]?.id) ?? '';

  const methods = useForm<OpenCashShiftFormValues>({
    // The schema's output has `countedCash: number`; the field holds null while empty.
    resolver: yupResolver(openCashShiftFormSchema) as unknown as Resolver<OpenCashShiftFormValues>,
    defaultValues: { branchId: initialBranchId, registerId: '', countedCash: null, differenceReason: '' },
  });
  const { setValue, getValues } = methods;

  const branchId = useWatch({ control: methods.control, name: 'branchId' });
  const registerId = useWatch({ control: methods.control, name: 'registerId' });
  const countedCash = useWatch({ control: methods.control, name: 'countedCash' });

  // The branches may arrive after the dialog opened
  useEffect(() => {
    if (!getValues('branchId') && initialBranchId) setValue('branchId', initialBranchId);
  }, [initialBranchId, getValues, setValue]);

  useEffect(() => {
    if (!branchId) return;
    let cancelled = false;
    setRegistersState({ kind: 'loading' });

    const show = (registers: OpenableCashRegisterRow[], offline: boolean) => {
      setRegistersState({ kind: 'ready', registers, offline });
      // Keep the picked register if it is still free; else the first free one
      const current = getValues('registerId');
      const free = registers.filter((r) => r.status === 'FREE');
      if (!free.some((r) => r.id === current)) setValue('registerId', free[0]?.id ?? '');
    };
    // Stage 19: without an answer, the list kept on the device (if any) lets the cashier open offline
    const fallBack = () => {
      const cached = readCachedOpenableRegisters(storeId, branchId);
      if (cached) show(cached, true);
      else setRegistersState({ kind: 'error' });
    };

    listOpenableRegistersAction(storeId, branchId)
      .then((result) => {
        if (cancelled) return;
        if (result.hasError || !result.payload) {
          setRegistersState({ kind: 'error' });
          return;
        }
        writeCachedOpenableRegisters(storeId, branchId, result.payload);
        show(result.payload, false);
      })
      .catch(() => {
        if (!cancelled) fallBack();
      });
    return () => { cancelled = true; };
  }, [storeId, branchId, reloadKey, getValues, setValue]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const state = await getQueuedCashShiftCloseState(await getQueueOwnerId(), storeId);
      if (cancelled) return;
      // The close went up: its register is free now, with its new "quedaron"
      if (queuedCloseRef.current !== 'none' && state === 'none') setReloadKey((k) => k + 1);
      queuedCloseRef.current = state;
      setQueuedClose(state);
    })();
    return () => { cancelled = true; };
  }, [storeId, queuedCloseCheck]);

  useEffect(() => {
    const recheck = () => setQueuedCloseCheck((k) => k + 1);
    window.addEventListener(POS_CASH_SHIFT_OPERATION_SYNCED_EVENT, recheck);
    window.addEventListener(OFFLINE_QUEUE_CHANGED_EVENT, recheck);
    const timer = queuedClose === 'none' ? null : window.setInterval(recheck, QUEUED_CLOSE_RECHECK_MS);
    return () => {
      window.removeEventListener(POS_CASH_SHIFT_OPERATION_SYNCED_EVENT, recheck);
      window.removeEventListener(OFFLINE_QUEUE_CHANGED_EVENT, recheck);
      if (timer !== null) window.clearInterval(timer);
    };
  }, [queuedClose]);

  // Without a branch the register list never loads: say why instead of loading forever
  const branchesFailed = branchesStatus === 'error' && branches.length === 0;
  const noBranches = branchesStatus === 'ready' && branches.length === 0;
  const showRegisters = !branchesFailed && !noBranches;

  const registers = registersState.kind === 'ready' ? registersState.registers : [];
  const freeRegisters = registers.filter((r) => r.status === 'FREE');
  const unavailableRegisters = registers.filter((r) => r.status !== 'FREE');
  const selectedRegister = freeRegisters.find((r) => r.id === registerId) ?? null;
  const expectedCash = selectedRegister?.lastClosedCash ?? 0;
  const difference = selectedRegister ? openingDifference(countedCash, expectedCash) : 0;
  const hasDifference = difference !== 0;

  function onSubmit(values: OpenCashShiftFormValues) {
    if (queuedClose === 'review') {
      toast.error(tDialog('previousCloseInReview'));
      return;
    }
    // Online, the opening waits for the previous close to go up; offline it is queued behind it
    if (queuedClose === 'pending' && !isBrowserOffline()) {
      toast.info(tDialog('previousClosePending'));
      return;
    }
    if (hasDifference && !values.differenceReason.trim()) {
      methods.setError('differenceReason', { message: CASH_REGISTERS_ERROR_MESSAGES.OPENING_REASON_REQUIRED });
      return;
    }

    // Stage 19 (spec §4.16): every opening carries a reference, so the same
    // opening queued after a lost answer is never recorded twice
    const clientReferenceId = crypto.randomUUID();
    // Validated by the schema: never null here
    const counted = values.countedCash ?? 0;
    const differenceReason = hasDifference ? values.differenceReason.trim() : undefined;
    const register = freeRegisters.find((r) => r.id === values.registerId);
    const branchName = branches.find((b) => b.id === values.branchId)?.name ?? '';

    /** Without connection (or without an answer): the opening waits in the queue and the POS goes on with it. */
    const queueOpening = async () => {
      const occurredAt = new Date();
      const operation: OfflineCashShiftOpenOperation = {
        kind: 'open',
        storeId,
        branchId: values.branchId,
        registerId: values.registerId,
        registerName: register?.name ?? '',
        branchName,
        countedCash: counted,
        differenceReason,
        clientReferenceId,
        occurredAt: occurredAt.toISOString(),
      };
      if (!(await queueOfflineCashShiftOperation(operation))) {
        toast.error(tDialog('queueFailed'));
        return;
      }
      const localShift: VisibleCashShiftSummary = {
        shiftId: '',
        clientReferenceId,
        register: { id: values.registerId, name: operation.registerName },
        branch: { id: values.branchId, name: branchName },
        openedAt: occurredAt,
        salesCount: 0,
        movements: [],
        pendingSupplierPayments: [],
      };
      setLocalShift?.(localShift);
      toast.success(tDialog('queued'));
      onOpened({
        shiftId: '',
        registerId: values.registerId,
        registerName: operation.registerName,
        branchId: values.branchId,
        openedAt: occurredAt,
        openingExpectedCash: expectedCash,
        openingCountedCash: counted,
        openingDifference: difference,
      });
      onOpenChange(false);
    };

    if (isBrowserOffline()) {
      startTransition(queueOpening);
      return;
    }

    startTransition(async () => {
      let result: Awaited<ReturnType<typeof openCashShiftAction>>;
      try {
        result = await openCashShiftAction({
          storeId,
          branchId: values.branchId,
          registerId: values.registerId,
          countedCash: values.countedCash,
          differenceReason,
          clientReferenceId,
        });
      } catch {
        // No server answer although the browser looks online: queue it (idempotent by reference)
        await queueOpening();
        return;
      }

      if (result.hasError || !result.payload) {
        toast.error(translateMessageKey(result.message, t, t('global.errors.unexpected'), result.messageValues));
        if (RELOAD_REGISTERS_ERRORS.includes(result.message)) setReloadKey((k) => k + 1);
        if (result.message === CASH_REGISTERS_ERROR_MESSAGES.SHIFT_ALREADY_OPEN) {
          // Opened somewhere else meanwhile (another tab or device): show that one
          void refresh();
          onOpenChange(false);
        }
        return;
      }

      toast.success(translateMessageKey(result.message, t, tDialog('done')));
      onOpened(result.payload);
      onOpenChange(false);
    });
  }

  return (
    <Dialog open onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{tDialog('title')}</DialogTitle>
          <DialogDescription>{tDialog('description')}</DialogDescription>
        </DialogHeader>
        <DialogBody>

          <FormProvider {...methods}>
            <form onSubmit={methods.handleSubmit(onSubmit)} className="space-y-4 py-2">
              {branches.length > 1 && (
                <SelectField
                  name="branchId"
                  label={tDialog('branchLabel')}
                  options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
                  isRequired
                />
              )}

              {branchesFailed && (
                <div className="flex items-center justify-between gap-2 text-sm text-destructive">
                  <span>{tDialog('branchesError')}</span>
                  <Button type="button" variant="outline" size="xs" onClick={onRetryBranches}>
                    {tDialog('retry')}
                  </Button>
                </div>
              )}
              {noBranches && (
                <p className="text-sm text-muted-foreground">{t('store.cashRegisters.noBranches')}</p>
              )}

              {showRegisters && registersState.kind === 'loading' && (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Spinner size="xs" />
                  {tDialog('loadingRegisters')}
                </p>
              )}
              {showRegisters && registersState.kind === 'error' && (
                <div className="flex items-center justify-between gap-2 text-sm text-destructive">
                  <span>{tDialog('registersError')}</span>
                  <Button type="button" variant="outline" size="xs" onClick={() => setReloadKey((k) => k + 1)}>
                    {tDialog('retry')}
                  </Button>
                </div>
              )}

              {queuedClose !== 'none' && (
                <p className="text-xs text-amber-700 dark:text-amber-400" role="status">
                  {tDialog(queuedClose === 'review' ? 'previousCloseInReview' : 'previousClosePending')}
                </p>
              )}

              {showRegisters && registersState.kind === 'ready' && (
                <>
                  {registersState.offline && (
                    <p className="text-xs text-amber-700 dark:text-amber-400">{tDialog('offlineNotice')}</p>
                  )}
                  {freeRegisters.length > 0 ? (
                    <SelectField
                      name="registerId"
                      label={tDialog('registerLabel')}
                      options={freeRegisters.map((register) => ({ value: register.id, label: register.name }))}
                      isRequired
                    />
                  ) : (
                    <p className="text-sm text-muted-foreground">{tDialog('noFreeRegisters')}</p>
                  )}

                  {unavailableRegisters.length > 0 && (
                    <ul className="space-y-1 text-xs text-muted-foreground" aria-label={tDialog('unavailableRegistersLabel')}>
                      {unavailableRegisters.map((register) => (
                        <li key={register.id}>
                          {tDialog(register.status === 'IN_USE' ? 'registerInUse' : 'registerPlanBlocked', { name: register.name })}
                        </li>
                      ))}
                    </ul>
                  )}

                  {selectedRegister && (
                    <>
                      <p className="text-sm text-muted-foreground">
                        {tDialog('lastClosedCash', { amount: formatCurrency(expectedCash) })}
                      </p>
                      <NumberField
                        name="countedCash"
                        label={tDialog('countedLabel')}
                        prefix="$"
                        min={0}
                        max={CASH_AMOUNT_MAX}
                        step={0.01}
                        isRequired
                        autoFocus
                      />
                      {hasDifference && (
                        <InputField
                          name="differenceReason"
                          label={tDialog('reasonLabel')}
                          placeholder={tDialog('reasonPlaceholder')}
                          description={tDialog('differenceNotice', { amount: formatCurrency(difference) })}
                          as="textarea"
                          rows={3}
                          maxLength={500}
                          isRequired
                        />
                      )}
                    </>
                  )}
                </>
              )}

              <DialogFooter>
                <CancelButton type="button" onClick={() => onOpenChange(false)} disabled={isPending} />
                <Button type="submit" disabled={isPending || !selectedRegister || queuedClose === 'review'} isLoading={isPending}>
                  {tDialog('submit')}
                </Button>
              </DialogFooter>
            </form>
          </FormProvider>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
