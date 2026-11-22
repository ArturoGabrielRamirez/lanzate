'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { FormProvider, useWatch } from 'react-hook-form';

import { CloseStepChecklist } from '@/features/cash-registers/components/pos/close-step-checklist';
import { CloseStepCount } from '@/features/cash-registers/components/pos/close-step-count';
import { CloseStepDone } from '@/features/cash-registers/components/pos/close-step-done';
import { CloseStepResult } from '@/features/cash-registers/components/pos/close-step-result';
import { CloseStepWithdrawal } from '@/features/cash-registers/components/pos/close-step-withdrawal';
import { useCloseCashShift } from '@/features/cash-registers/hooks/use-close-cash-shift';
import { useCloseCashShiftSource } from '@/features/cash-registers/hooks/use-close-cash-shift-source';
import type { CloseCashShiftDialogProps, CloseCashShiftStep } from '@/features/cash-registers/types/cash-registers.types';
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

const STEP_NUMBER: Record<CloseCashShiftStep, number> = {
  checklist: 1,
  count: 2,
  result: 3,
  withdrawal: 4,
  done: 5,
};

/**
 * Close Cash Shift Dialog
 *
 * Closes the POS's own shift in steps (spec §4.5, §6.1); the steps and the
 * blind-close rule (Q1) live in `useCloseCashShift`. Mounted once by the POS
 * page while open — not inside the bar or the panel — and it keeps the shift
 * it opened with, so step 5 still shows after the POS reloads without a
 * shift.
 *
 * Stage 13: the shift comes from `useCloseCashShiftSource` — the POS's own
 * (`PosCashShiftContext`) or, from the cash-registers screen, someone else's
 * (`CloseCashShiftSourceContext`, mounted by `CloseForeignCashShiftDialog`).
 */
export function CloseCashShiftDialog({ storeId, subdomain, onOpenChange }: CloseCashShiftDialogProps) {
  const t = useTranslations('store.cashRegisters.closeShiftDialog');
  const locale = useLocale();
  const { data, shift } = useCloseCashShiftSource();
  const close = useCloseCashShift({ onShiftGone: () => onOpenChange(false), storeId });
  const { methods, step, setStep, snapshot, isPending } = close;
  const countedCash = useWatch({ control: methods.control, name: 'countedCash' });

  // Nothing to close (the shift went away before the dialog opened)
  useEffect(() => {
    if (!snapshot) onOpenChange(false);
  }, [snapshot, onOpenChange]);

  if (!snapshot) return null;

  const canRecordMovements = data?.canRecordMovements ?? false;

  return (
    <Dialog open onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>
            {t('description', { register: snapshot.registerName, branch: snapshot.branchName, step: STEP_NUMBER[step], total: 5 })}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>

          <FormProvider {...methods}>
            {/*
              Step 1 stays outside the <form>: its nested dialogs (movement, void)
              have forms of their own, and React bubbles their submit through the
              portal up to this one.
            */}
            {step === 'checklist' && shift && shift.shiftId === snapshot.shiftId && (
              <div className="py-2">
                <CloseStepChecklist storeId={storeId} shift={shift} canRecordMovements={canRecordMovements} />
              </div>
            )}
            {/*
              `noValidate`: the NumberField marks its input natively invalid while
              the field has an RHF error, and the browser would cancel the submit
              before the step's `trigger` could re-check the corrected value.
            */}
            <form
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                if (step === 'count') close.goToResult();
                else if (step === 'result') close.goToWithdrawal();
                else if (step === 'withdrawal') close.submitClose();
              }}
              className="space-y-4 py-2"
            >
              {step === 'count' && (
                <CloseStepCount
                  seesExpectedLive={close.seesExpectedLive}
                  expectedCash={close.expectedCash}
                  difference={close.difference}
                />
              )}
              {step === 'result' && (
                <CloseStepResult
                  expectedCash={close.expectedCash}
                  difference={close.difference}
                  reasonRequired={close.reasonRequired}
                  closeTolerance={close.closeTolerance}
                />
              )}
              {step === 'withdrawal' && close.offlineClose && (
                <p className="text-sm text-amber-700 dark:text-amber-400">
                  {t(close.queuedBehindPending ? 'offline.pendingNotice' : 'offline.notice')}
                </p>
              )}
              {step === 'withdrawal' && <CloseStepWithdrawal countedCash={countedCash ?? 0} />}
              {step === 'done' && close.queuedOffline && (
                <p className="text-sm text-muted-foreground">
                  {t(close.queuedBehindPending ? 'offline.pendingQueued' : 'offline.queued', { register: snapshot.registerName })}
                </p>
              )}
              {step === 'done' && close.result && (
                <CloseStepDone
                  result={close.result}
                  registerName={snapshot.registerName}
                  // The closing ticket (stage 12): the close answers the shift id
                  receiptHref={subdomain ? `/${locale}/stores/${subdomain}/cash-shifts/${close.result.shiftId}/print` : null}
                />
              )}

              <DialogFooter>
                {step === 'checklist' && (
                  <>
                    <CancelButton type="button" onClick={() => onOpenChange(false)} />
                    <Button type="button" onClick={() => setStep('count')}>
                      {t('checklist.confirm')}
                    </Button>
                  </>
                )}
                {step === 'count' && (
                  <>
                    <Button type="button" variant="outline" onClick={() => setStep('checklist')} disabled={isPending}>
                      {t('back')}
                    </Button>
                    <Button type="submit" disabled={isPending} isLoading={isPending}>
                      {close.seesExpectedLive ? t('next') : t('count.reveal')}
                    </Button>
                  </>
                )}
                {step === 'result' && (
                  <>
                    <Button type="button" variant="outline" onClick={() => setStep('count')} disabled={isPending}>
                      {t('back')}
                    </Button>
                    <Button type="submit" disabled={isPending} isLoading={isPending}>
                      {t('next')}
                    </Button>
                  </>
                )}
                {step === 'withdrawal' && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      // Without connection there is no result step (no expected): back to the count
                      onClick={() => setStep(close.offlineClose ? 'count' : 'result')}
                      disabled={isPending}
                    >
                      {t('back')}
                    </Button>
                    <Button type="submit" disabled={isPending} isLoading={isPending}>
                      {t('withdrawal.submit')}
                    </Button>
                  </>
                )}
                {step === 'done' && (
                  <Button type="button" onClick={() => onOpenChange(false)}>
                    {t('done.finish')}
                  </Button>
                )}
              </DialogFooter>
            </form>
          </FormProvider>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
