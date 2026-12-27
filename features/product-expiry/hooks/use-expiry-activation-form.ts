'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { activateExpiryWithLotsAction, getExpiryActivationPreviewAction } from '@/features/product-expiry/actions';
import {
  EXPIRY_ACTIVATION_MAX_LOTS,
  EXPIRY_ACTIVATION_MAX_LOTS_PER_GAP,
} from '@/features/product-expiry/constants/expiry-activation.constants';
import { PRODUCT_EXPIRY_ERROR_MESSAGES, PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import type {
  ExpiryActivationDrafts,
  ExpiryActivationGapState,
  ExpiryActivationLotDraft,
  ExpiryActivationPreview,
  ExpiryActivationStep,
  UseExpiryActivationFormParams,
  UseExpiryActivationFormResult,
} from '@/features/product-expiry/types';
import {
  activationGapKey,
  buildActivationDrafts,
  createLotDraft,
  draftsHaveData,
  draftsToInitialLots,
  nextLotDraftId,
  sumLotQuantities,
  withLotCode,
  withLotDate,
} from '@/features/product-expiry/utils/expiry-activation-drafts';
import { computeDeclarableAmount, validateInitialLots } from '@/features/product-expiry/utils/validate-initial-lots';

function firstStepOf(preview: ExpiryActivationPreview): ExpiryActivationStep {
  return preview.openOrders && preview.openOrders.count > 0 ? 'orders' : 'lots';
}

/**
 * State and actions of the initial-lots wizard: one card per variant × branch with its lots, the same
 * validation the server runs (validateInitialLots), "same date for all", reloading the preview when the
 * stock changed meanwhile (STOCK_LOT_GAP_CHANGED, keeping what was typed) and the discard confirmation.
 * It uses plain state, not react-hook-form: every field is controlled and the whole form is one pure check.
 */
export function useExpiryActivationForm({
  open,
  onOpenChange,
  subdomain,
  productId,
  preview: initialPreview,
  onActivated,
}: UseExpiryActivationFormParams): UseExpiryActivationFormResult {
  const t = useTranslations('store.productExpiry.activation');
  const tGlobal = useTranslations();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [preview, setPreview] = useState(initialPreview);
  const [drafts, setDrafts] = useState<ExpiryActivationDrafts>(() =>
    buildActivationDrafts(initialPreview.gaps, null, nextLotDraftId),
  );
  const [step, setStep] = useState<ExpiryActivationStep>(() => firstStepOf(initialPreview));
  const [sameDate, setSameDate] = useState('');
  const [gapChanged, setGapChanged] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);

  // Each time the wizard opens it starts from the preview it was given (not from the last time it was open)
  const latestPreview = useRef(initialPreview);
  useEffect(() => {
    latestPreview.current = initialPreview;
  }, [initialPreview]);
  useEffect(() => {
    if (!open) return;
    const fresh = latestPreview.current;
    setPreview(fresh);
    setDrafts(buildActivationDrafts(fresh.gaps, null, nextLotDraftId));
    setStep(firstStepOf(fresh));
    setSameDate('');
    setGapChanged(false);
    setDiscardOpen(false);
  }, [open]);

  const isNoticeMode = preview.blockingGaps.length > 0 || preview.tooManyGaps;
  const hasOrdersStep = !isNoticeMode && firstStepOf(preview) === 'orders';

  const lots = useMemo(() => draftsToInitialLots(preview.gaps, drafts), [preview.gaps, drafts]);
  const lotCount = lots.length;

  const gapStates = useMemo<ExpiryActivationGapState[]>(
    () =>
      preview.gaps.map((gap) => {
        const gapLots = drafts[activationGapKey(gap)] ?? [];
        return {
          gap,
          expected: computeDeclarableAmount(gap),
          assigned: sumLotQuantities(gapLots),
          lots: gapLots,
          isComplete: validateInitialLots([gap], draftsToInitialLots([gap], drafts), preview.today).ok,
        };
      }),
    [preview.gaps, preview.today, drafts],
  );

  const canConfirm =
    !isNoticeMode && preview.gaps.length > 0 && !isPending && validateInitialLots(preview.gaps, lots, preview.today).ok;
  const hasData = !isNoticeMode && draftsHaveData(preview.gaps, drafts);

  function updateGapLots(gapKey: string, update: (current: ExpiryActivationLotDraft[]) => ExpiryActivationLotDraft[]) {
    setDrafts((current) => ({ ...current, [gapKey]: update(current[gapKey] ?? []) }));
  }

  function updateLot(gapKey: string, lotId: string, update: (lot: ExpiryActivationLotDraft) => ExpiryActivationLotDraft) {
    updateGapLots(gapKey, (current) => current.map((lot) => (lot.id === lotId ? update(lot) : lot)));
  }

  function canSplit(gapKey: string): boolean {
    return (drafts[gapKey]?.length ?? 0) < EXPIRY_ACTIVATION_MAX_LOTS_PER_GAP && lotCount < EXPIRY_ACTIVATION_MAX_LOTS;
  }

  function splitLot(gapKey: string) {
    const state = gapStates.find((candidate) => activationGapKey(candidate.gap) === gapKey);
    if (!state || !canSplit(gapKey)) return;
    const missing = state.expected - state.assigned;
    updateGapLots(gapKey, (current) => [...current, createLotDraft(nextLotDraftId(), missing > 0 ? missing : null)]);
  }

  function removeLot(gapKey: string, lotId: string) {
    updateGapLots(gapKey, (current) => (current.length <= 1 ? current : current.filter((lot) => lot.id !== lotId)));
  }

  const canApplySameDate = sameDate !== '' && sameDate >= preview.today && !isPending;

  function applySameDate() {
    if (!canApplySameDate) return;
    setDrafts((current) =>
      Object.fromEntries(
        Object.entries(current).map(([key, gapLots]) => [
          key,
          gapLots.map((lot) => (lot.expiryDate ? lot : withLotDate(lot, sameDate))),
        ]),
      ),
    );
  }

  function closeAndRefresh() {
    onOpenChange(false);
    router.refresh();
  }

  /** The stock changed meanwhile: ask for the preview again and keep what was typed for the gaps that remain. */
  async function reloadPreview() {
    const result = await getExpiryActivationPreviewAction(subdomain, productId);
    if (result.hasError || !result.payload) {
      toast.error(
        translateMessageKey(result.message, tGlobal, tGlobal(PRODUCT_EXPIRY_ERROR_MESSAGES.ACTION_FAILED), result.messageValues),
      );
      return;
    }

    const next = result.payload;
    if (next.alreadyTracking) {
      closeAndRefresh();
      return;
    }
    if (next.gaps.length === 0 && next.blockingGaps.length === 0 && !next.tooManyGaps) {
      // Nothing left to load as lots: the product can be activated directly
      toast.info(t('gapsClearedNotice'));
      closeAndRefresh();
      return;
    }

    setPreview(next);
    setDrafts((current) => buildActivationDrafts(next.gaps, current, nextLotDraftId));
    setGapChanged(true);
  }

  function confirm() {
    if (!canConfirm) return;
    startTransition(async () => {
      try {
        const result = await activateExpiryWithLotsAction(subdomain, {
          productId,
          expectedGaps: preview.gaps.map(({ variantId, branchId, stock, lots: gapLots }) => ({
            variantId,
            branchId,
            stock,
            lots: gapLots,
          })),
          lots,
        });

        if (result.hasError) {
          if (result.message === PRODUCT_EXPIRY_ERROR_MESSAGES.STOCK_LOT_GAP_CHANGED) {
            await reloadPreview();
            return;
          }
          toast.error(
            translateMessageKey(result.message, tGlobal, tGlobal(PRODUCT_EXPIRY_ERROR_MESSAGES.ACTION_FAILED), result.messageValues),
          );
          if (result.message === PRODUCT_EXPIRY_ERROR_MESSAGES.PRODUCT_ALREADY_TRACKING_EXPIRY) closeAndRefresh();
          return;
        }

        toast.success(
          tGlobal(PRODUCT_EXPIRY_SUCCESS_MESSAGES.EXPIRY_ACTIVATED_WITH_LOTS, {
            lotsCreated: result.payload?.lotsCreated ?? lotCount,
          }),
        );
        onActivated?.();
        closeAndRefresh();
      } catch {
        // No connection: an error thrown inside a transition action reaches the error boundary. The wizard
        // stays open with what was typed so the user can try again (nothing to refresh: nothing was closed)
        toast.error(tGlobal(PRODUCT_EXPIRY_ERROR_MESSAGES.ACTION_FAILED));
      }
    });
  }

  function requestOpenChange(next: boolean) {
    if (next) {
      onOpenChange(true);
      return;
    }
    if (isPending) return;
    if (hasData) {
      setDiscardOpen(true);
      return;
    }
    onOpenChange(false);
  }

  function discard() {
    setDiscardOpen(false);
    onOpenChange(false);
  }

  return {
    preview,
    isNoticeMode,
    step,
    hasOrdersStep,
    gapStates,
    lotCount,
    canSplit,
    gapChanged,
    sameDate,
    setSameDate,
    applySameDate,
    canApplySameDate,
    changeQuantity: (gapKey, lotId, quantity) => updateLot(gapKey, lotId, (lot) => ({ ...lot, quantity })),
    changeDate: (gapKey, lotId, expiryDate) => updateLot(gapKey, lotId, (lot) => withLotDate(lot, expiryDate)),
    changeCode: (gapKey, lotId, batchCode) => updateLot(gapKey, lotId, (lot) => withLotCode(lot, batchCode)),
    splitLot,
    removeLot,
    goToLots: () => setStep('lots'),
    goToOrders: () => setStep('orders'),
    hasData,
    canConfirm,
    isPending,
    confirm,
    discardOpen,
    requestOpenChange,
    setDiscardOpen,
    discard,
  };
}
