'use client';


import { PenLine } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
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
import { formatNumber } from '@/features/global/utils/format-currency';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { approveBatchAdjustmentAction } from '@/features/product-expiry/actions/approve-batch-adjustment.action';
import { CloseReportButton } from '@/features/product-expiry/components/close-report-button';
import {
  PRODUCT_EXPIRY_ERROR_MESSAGES,
  PRODUCT_EXPIRY_SUCCESS_MESSAGES,
} from '@/features/product-expiry/constants/messages';
import type { CorrectionApprovalDialogProps } from '@/features/product-expiry/types';

export function CorrectionApprovalDialog({
  adjustment,
  batch,
  subdomain,
  open,
  onOpenChange,
}: CorrectionApprovalDialogProps) {
  const t = useTranslations('store.productExpiry');
  const tGlobal = useTranslations();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [correctedQuantity, setCorrectedQuantity] = useState<number | null>(batch.quantity);

  function handleApprove() {
    if (correctedQuantity === null) {
      toast.error(t('correction.quantityRequired'));
      return;
    }

    startTransition(async () => {
      const result = await approveBatchAdjustmentAction(subdomain, {
        adjustmentId: adjustment.id,
        newQuantity: correctedQuantity,
      });
      if (result.hasError) {
        toast.error(translateMessageKey(result.message, tGlobal, tGlobal(PRODUCT_EXPIRY_ERROR_MESSAGES.ACTION_FAILED), result.messageValues));
        return;
      }
      toast.success(tGlobal(PRODUCT_EXPIRY_SUCCESS_MESSAGES.BATCH_ADJUSTMENT_APPROVED));
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PenLine className="size-5" />
            {t('correction.dialogTitle')}
          </DialogTitle>
          <DialogDescription>
            {t('correction.dialogDescription')}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>

          <div className="flex flex-col gap-4 py-2">
            {/* Reporter's reason — read-only context for the approver */}
            <div className="rounded-lg border bg-muted/40 p-3 flex flex-col gap-1">
              <span className="text-xs text-muted-foreground">{t('correction.reasonLabel')}</span>
              <span className="text-sm">{adjustment.reason}</span>
            </div>

            {/* Summary of current batch quantity */}
            <div className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
              {t('correction.originalSummary', { quantity: formatNumber(batch.quantity) })}
            </div>

            {/* Corrected quantity */}
            <NumberField
              showStepper
              label={t('correction.newQuantityLabel')}
              value={correctedQuantity}
              controlledOnChange={(val) => setCorrectedQuantity(val)}
              min={0}
              step={1}
              allowDecimals={false}
              disabled={isPending}
            />
          </div>

          <DialogFooter>
            <CancelButton
              type="button"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
              label={t('correction.cancel')}
            />
            <CloseReportButton
              adjustmentId={adjustment.id}
              subdomain={subdomain}
              mode="reject"
              disabled={isPending}
              onClosed={() => onOpenChange(false)}
            />
            <Button type="button" onClick={handleApprove} isLoading={isPending}>
              {t('correction.submit')}
            </Button>
          </DialogFooter>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
