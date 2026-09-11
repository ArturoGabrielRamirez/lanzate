'use client';

import { useState, useTransition } from 'react';

import { RefreshCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { approveBatchAdjustmentAction } from '@/features/product-expiry/actions/approve-batch-adjustment.action';
import {
  PRODUCT_EXPIRY_ERROR_MESSAGES,
  PRODUCT_EXPIRY_SUCCESS_MESSAGES,
} from '@/features/product-expiry/constants/messages';
import type { BatchAdjustment, ProductBatchRow } from '@/features/product-expiry/types';
import { Button } from '@/features/global/components/button/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { NumberField } from '@/features/global/components/form/number-field';
import { Input } from '@/features/shadcn/components/ui/input';
import { Label } from '@/features/shadcn/components/ui/label';

export interface RenewalApprovalDialogProps {
  adjustment: BatchAdjustment;
  batch: ProductBatchRow;
  subdomain: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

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
        toast.error(tGlobal(result.message ?? PRODUCT_EXPIRY_ERROR_MESSAGES.ACTION_FAILED));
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

        <div className="flex flex-col gap-4 py-2">
          {/* Summary of original batch */}
          <div className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
            {t('renewal.originalSummary', { quantity: batch.quantity.toLocaleString('es-AR') })}
          </div>

          {/* New quantity */}
          <NumberField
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
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            {t('renewal.cancel')}
          </Button>
          <Button type="button" onClick={handleApprove} isLoading={isPending}>
            {t('renewal.submit')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
