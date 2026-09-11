'use client';

/**
 * CreateBatchDialog Component
 *
 * Dialog (desktop) / Drawer (mobile) for registering a new product batch
 * with an expiry date.
 *
 * Form fields: batchCode (optional), quantity (required), expiryDate (required),
 * receivedAt (required, defaults to today), branchId (required — select from store branches).
 */

import { useEffect, useState, useTransition } from 'react';

import { Boxes } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { createBatchAction } from '@/features/product-expiry/actions/create-batch.action';
import { PRODUCT_EXPIRY_ERROR_MESSAGES, PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import type { CreateBatchDialogProps } from '@/features/product-expiry/types';
import { Button } from '@/features/global/components/button/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { Input } from '@/features/shadcn/components/ui/input';
import { Label } from '@/features/shadcn/components/ui/label';
import { getBranchesAction } from '@/features/stores/actions/get-branches.action';

function todayDateString(): string {
  return new Date().toISOString().split('T')[0];
}

export function CreateBatchDialog({
  storeId,
  subdomain,
  productId,
  variantId,
  open,
  onOpenChange,
}: CreateBatchDialogProps) {
  const t = useTranslations('store.productExpiry');
  const tGlobal = useTranslations();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [batchCode, setBatchCode] = useState('');
  const [quantity, setQuantity] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [receivedAt, setReceivedAt] = useState(todayDateString());
  const [branchId, setBranchId] = useState('');
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);

  // Fetch store branches when dialog opens
  useEffect(() => {
    if (!open) return;
    getBranchesAction({ storeId, page: 1, pageSize: 100 }).then((result) => {
      if (!result.hasError && result.payload) {
        const paginatedBranches = result.payload as { data: { id: string; name: string }[] };
        const branchList = paginatedBranches.data ?? [];
        setBranches(branchList);
        if (branchList.length === 1) {
          setBranchId(branchList[0].id);
        }
      }
    });
  }, [open, storeId]);

  function handleSubmit() {
    if (!quantity || parseInt(quantity, 10) < 1) {
      toast.error(t('create.quantityRequired'));
      return;
    }
    if (!expiryDate) {
      toast.error(t('create.expiryDateRequired'));
      return;
    }
    if (!branchId) {
      toast.error(t('create.branchRequired'));
      return;
    }

    startTransition(async () => {
      const result = await createBatchAction(subdomain, {
        productId,
        variantId: variantId ?? null,
        branchId,
        batchCode: batchCode.trim() || null,
        quantity: parseInt(quantity, 10),
        expiryDate: new Date(expiryDate),
        receivedAt: new Date(receivedAt),
      });

      if (result.hasError) {
        toast.error(tGlobal(result.message ?? PRODUCT_EXPIRY_ERROR_MESSAGES.CREATE_FAILED));
        return;
      }

      toast.success(tGlobal(PRODUCT_EXPIRY_SUCCESS_MESSAGES.BATCH_CREATED));
      setBatchCode('');
      setQuantity('');
      setExpiryDate('');
      setReceivedAt(todayDateString());
      setBranchId('');
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Boxes className="size-5" />
            {t('create.dialogTitle')}
          </DialogTitle>
          <DialogDescription>
            {t('create.dialogDescription')}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-2">
          {/* Branch */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="batch-branch">{t('create.branchLabel')}</Label>
            <select
              id="batch-branch"
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              disabled={isPending || branches.length === 0}
              className="rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
            >
              <option value="">{t('create.branchPlaceholder')}</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          {/* Quantity */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="batch-quantity">{t('create.quantityLabel')}</Label>
            <Input
              id="batch-quantity"
              type="number"
              min={1}
              step={1}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="0"
              disabled={isPending}
            />
          </div>

          {/* Expiry date */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="batch-expiry">{t('create.expiryDateLabel')}</Label>
            <Input
              id="batch-expiry"
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              disabled={isPending}
            />
          </div>

          {/* Received at */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="batch-received">{t('create.receivedAtLabel')}</Label>
            <Input
              id="batch-received"
              type="date"
              value={receivedAt}
              onChange={(e) => setReceivedAt(e.target.value)}
              disabled={isPending}
            />
          </div>

          {/* Batch code (optional) */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="batch-code">{t('create.batchCodeLabel')}</Label>
            <Input
              id="batch-code"
              type="text"
              value={batchCode}
              onChange={(e) => setBatchCode(e.target.value)}
              placeholder={t('create.batchCodePlaceholder')}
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
            {t('create.cancel')}
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            isLoading={isPending}
          >
            {t('create.submit')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
