'use client';

/**
 * ReconcileStockDialog — "Igualar el stock a los lotes" (bloque 2)
 *
 * Confirms setting a variant × branch's stock to what its lots add up to. The
 * server rejects it if stock or lots changed since this screen loaded.
 */

import { Scale } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';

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
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { reconcileStockToLotsAction } from '@/features/product-expiry/actions/reconcile-stock-to-lots.action';
import { PRODUCT_EXPIRY_ERROR_MESSAGES, PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import type { StockLotGapDialogProps } from '@/features/product-expiry/types';
import { describeGapTarget } from '@/features/product-expiry/utils/describe-gap-target';

export function ReconcileStockDialog({ gap, subdomain, open, onOpenChange }: StockLotGapDialogProps) {
  const t = useTranslations('store.productExpiry.stockGaps.reconcileDialog');
  const tGlobal = useTranslations();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const values = { target: describeGapTarget(gap), stock: gap.stock, lots: gap.lots, count: Math.abs(gap.stock - gap.lots) };

  function handleSubmit() {
    startTransition(async () => {
      const result = await reconcileStockToLotsAction(subdomain, {
        variantId: gap.variantId,
        branchId: gap.branchId,
        expectedStock: gap.stock,
        expectedLots: gap.lots,
      });

      if (result.hasError) {
        toast.error(
          translateMessageKey(result.message, tGlobal, tGlobal(PRODUCT_EXPIRY_ERROR_MESSAGES.ACTION_FAILED), result.messageValues),
        );
        router.refresh();
        return;
      }

      toast.success(tGlobal(PRODUCT_EXPIRY_SUCCESS_MESSAGES.STOCK_RECONCILED));
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Scale className="size-5" />
            {t('title')}
          </DialogTitle>
          <DialogDescription>{t(gap.stock > gap.lots ? 'descriptionDown' : 'descriptionUp', values)}</DialogDescription>
        </DialogHeader>
        <DialogBody>

          <p className="text-xs text-muted-foreground">{t('note')}</p>

          <DialogFooter>
            <CancelButton type="button" onClick={() => onOpenChange(false)} disabled={isPending} label={t('cancel')} />
            <Button type="button" onClick={handleSubmit} isLoading={isPending}>
              {t('submit')}
            </Button>
          </DialogFooter>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
