'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createElement, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { getExpiryActivationPreviewAction } from '@/features/product-expiry/actions';
import { ExpiryActivationWizard } from '@/features/product-expiry/components/expiry-activation-wizard';
import { PRODUCT_EXPIRY_ERROR_MESSAGES, PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import type {
  ExpiryActivationPreview,
  UseExpiryActivationParams,
  UseExpiryActivationResult,
} from '@/features/product-expiry/types';

/**
 * Common logic of the entry points that turn expiry tracking on (spec 6.2). Every start() asks for a fresh
 * preview and then decides: notice or wizard when there is stock without lots, direct activation when there
 * is none. The wizard does its own success (toast, close, refresh); only the direct activation does it here.
 */
export function useExpiryActivation({
  subdomain,
  productId,
  activateDirect,
  directPermission,
  onActivated,
}: UseExpiryActivationParams): UseExpiryActivationResult {
  const t = useTranslations('store.productExpiry.activation');
  const tGlobal = useTranslations();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [preview, setPreview] = useState<ExpiryActivationPreview | null>(null);
  const [open, setOpen] = useState(false);
  // A new key per opening: the wizard keeps what it was given until it is mounted again
  const [openings, setOpenings] = useState(0);

  function showError(message: string, values?: Parameters<typeof translateMessageKey>[3]) {
    toast.error(translateMessageKey(message, tGlobal, tGlobal(PRODUCT_EXPIRY_ERROR_MESSAGES.ACTION_FAILED), values));
  }

  function openWizard(next: ExpiryActivationPreview) {
    setPreview(next);
    setOpenings((current) => current + 1);
    setOpen(true);
  }

  async function run(canRetry: boolean) {
    const result = await getExpiryActivationPreviewAction(subdomain, productId);
    if (result.hasError || !result.payload) {
      showError(result.message, result.messageValues);
      return;
    }
    const next = result.payload;

    // With too many gaps both lists come empty: look at the flag before the "no gaps" case
    if (next.tooManyGaps || next.blockingGaps.length > 0) {
      openWizard(next);
      return;
    }

    if (next.alreadyTracking) {
      router.refresh();
      return;
    }

    if (next.gaps.length > 0) {
      // Loading the lots needs both permissions
      if (!next.canDeclareLots || !next.canActivateDirect) {
        toast.error(t('noPermission'));
        return;
      }
      openWizard(next);
      return;
    }

    const canActivate = directPermission === 'can_update_products' ? next.canActivateDirect : next.canDeclareLots;
    if (!canActivate) {
      toast.error(t('noPermission'));
      return;
    }

    const activation = await activateDirect();
    if (activation.hasError) {
      // Stock appeared between the preview and the activation: look again
      if (canRetry && activation.message === PRODUCT_EXPIRY_ERROR_MESSAGES.PRODUCT_HAS_UNTRACKED_STOCK) {
        await run(false);
        return;
      }
      showError(activation.message, activation.messageValues);
      return;
    }

    toast.success(tGlobal(PRODUCT_EXPIRY_SUCCESS_MESSAGES.TRACKING_ENABLED));
    onActivated?.();
    router.refresh();
  }

  function start() {
    // Busy or wizard already open: another preview would remount the wizard and lose what was typed
    if (isPending || open) return;
    startTransition(async () => {
      try {
        await run(true);
      } catch {
        // No connection: an error thrown inside a transition action reaches the error boundary
        showError(PRODUCT_EXPIRY_ERROR_MESSAGES.ACTION_FAILED);
        // The direct activation may have been applied on the server before the response got lost
        router.refresh();
      }
    });
  }

  const wizard = preview
    ? createElement(ExpiryActivationWizard, {
        key: openings,
        open,
        onOpenChange: setOpen,
        subdomain,
        productId,
        preview,
        onActivated,
      })
    : null;

  return { start, isPending, wizard };
}
