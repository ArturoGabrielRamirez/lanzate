'use client';

import { PackageCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState, useTransition } from 'react';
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
import { NumberField } from '@/features/global/components/form/number-field';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { formatNumber } from '@/features/global/utils/format-currency';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { resolveBatchHoldAction } from '@/features/product-expiry/actions/resolve-batch-hold.action';
import { PRODUCT_EXPIRY_ERROR_MESSAGES, PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import type { ResolveBatchHoldDialogProps } from '@/features/product-expiry/types';

export function ResolveBatchHoldDialog({
  batch,
  subdomain,
  open,
  onOpenChange,
}: ResolveBatchHoldDialogProps) {
  const t = useTranslations('store.productExpiry');
  const tGlobal = useTranslations();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [creditedQty, setCreditedQty] = useState<number | null>(batch.quantity);

  // Reset to full quantity each time the dialog opens
  useEffect(() => {
    if (open) setCreditedQty(batch.quantity);
  }, [open, batch.quantity]);

  const pricingSource = batch.variant ?? batch.product.variants?.[0] ?? null;
  const unitValue = Number(pricingSource?.cost ?? pricingSource?.price ?? 0);

  const lostUnits = batch.quantity - (creditedQty ?? batch.quantity);
  const lostAmount = lostUnits * unitValue;

  function handleSubmit() {
    startTransition(async () => {
      const result = await resolveBatchHoldAction(subdomain, {
        batchId: batch.id,
        creditedQuantity: creditedQty ?? batch.quantity,
      });
      if (result.hasError) {
        toast.error(translateMessageKey(result.message, tGlobal, tGlobal(PRODUCT_EXPIRY_ERROR_MESSAGES.ACTION_FAILED), result.messageValues));
        return;
      }
      toast.success(tGlobal(PRODUCT_EXPIRY_SUCCESS_MESSAGES.BATCH_HOLD_RESOLVED));
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PackageCheck className="size-5" />
            {t('resolveHold.dialogTitle')}
          </DialogTitle>
          <DialogDescription>
            {t('resolveHold.dialogDescription')}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>

          <div className="flex flex-col gap-4 py-2">
            <NumberField
              showStepper
              label={t('resolveHold.creditedQtyLabel')}
              value={creditedQty}
              controlledOnChange={(val) => setCreditedQty(val)}
              min={1}
              max={batch.quantity}
              step={1}
              allowDecimals={false}
              disabled={isPending}
            />

            {/* Summary box */}
            <div className="rounded-lg border bg-muted/40 p-4 flex flex-col gap-2 text-sm">
              <Row label={t('resolveHold.originalQty')}>
                <span className="tabular-nums">{formatNumber(batch.quantity)}</span>
              </Row>
              <Row label={t('resolveHold.creditedQty')}>
                <span className="tabular-nums font-medium text-green-600 dark:text-green-400">
                  {formatNumber(creditedQty ?? batch.quantity)}
                </span>
              </Row>
              {lostUnits > 0 && (
                <>
                  <div className="border-t border-dashed my-1" />
                  <Row label={t('resolveHold.lostUnits')}>
                    <span className="tabular-nums text-destructive">{formatNumber(lostUnits)}</span>
                  </Row>
                  {unitValue > 0 && (
                    <Row label={t('resolveHold.lostAmount')}>
                      <span className="tabular-nums font-semibold text-destructive">
                        {formatCurrency(lostAmount)}
                      </span>
                    </Row>
                  )}
                </>
              )}
              {lostUnits === 0 && (
                <p className="text-xs text-muted-foreground">{t('resolveHold.fullCreditNote')}</p>
              )}
            </div>
          </div>

          <DialogFooter>
            <CancelButton
              type="button"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
              label={t('resolveHold.cancel')}
            />
            <Button type="button" onClick={handleSubmit} isLoading={isPending}>
              {t('resolveHold.submit')}
            </Button>
          </DialogFooter>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}
