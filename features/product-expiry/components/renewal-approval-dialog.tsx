'use client';


import { RefreshCw } from 'lucide-react';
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
import type { RenewalApprovalDialogProps } from '@/features/product-expiry/types';
import { Input } from '@/features/shadcn/components/ui/input';
import { Label } from '@/features/shadcn/components/ui/label';

export function RenewalApprovalDialog({
  adjustment,
  batch,
  subdomain,
  open,
  onOpenChange,
}: RenewalApprovalDialogProps) {
  const t = useTranslations('store.productExpiry');
  const tGlobal = useTranslations();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [newQuantity, setNewQuantity] = useState<number | null>(batch.quantity);
  const [newExpiryDate, setNewExpiryDate] = useState('');

  function handleApprove() {
    if (!newExpiryDate) {
      toast.error(t('renewal.expiryDateRequired'));
      return;
    }

    startTransition(async () => {
      const result = await approveBatchAdjustmentAction(subdomain, {
        adjustmentId: adjustment.id,
        newQuantity: newQuantity ?? batch.quantity,
        newExpiryDate: new Date(newExpiryDate),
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
            <RefreshCw className="size-5" />
            {t('renewal.dialogTitle')}
          </DialogTitle>
          <DialogDescription>
            {t('renewal.dialogDescription')}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>

          <div className="flex flex-col gap-4 py-2">
            {/* Summary of original batch */}
            <div className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
              {t('renewal.originalSummary', { quantity: formatNumber(batch.quantity) })}
            </div>

            {/* New quantity */}
            <NumberField
              showStepper
              label={t('renewal.newQuantityLabel')}
              value={newQuantity}
              controlledOnChange={(val) => setNewQuantity(val)}
              min={1}
              step={1}
              allowDecimals={false}
              disabled={isPending}
            />

            {/* New expiry date */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="renewal-expiry">{t('renewal.newExpiryDateLabel')}</Label>
              <Input
                id="renewal-expiry"
                type="date"
                value={newExpiryDate}
                onChange={(e) => setNewExpiryDate(e.target.value)}
                disabled={isPending}
              />
            </div>
          </div>

          <DialogFooter>
            <CancelButton
              type="button"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
              label={t('renewal.cancel')}
            />
            <CloseReportButton
              adjustmentId={adjustment.id}
              subdomain={subdomain}
              mode="reject"
              disabled={isPending}
              onClosed={() => onOpenChange(false)}
            />
            <Button type="button" onClick={handleApprove} isLoading={isPending}>
              {t('renewal.submit')}
            </Button>
          </DialogFooter>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
