'use client';

import { ClipboardCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/features/global/components/button/button';
import { CancelButton } from '@/features/global/components/button/cancel-button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { formatShortDate } from '@/features/global/utils/date-formatting';
import { formatCurrency, formatNumber } from '@/features/global/utils/format-currency';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { approveBatchAdjustmentAction } from '@/features/product-expiry/actions/approve-batch-adjustment.action';
import {
  PRODUCT_EXPIRY_ERROR_MESSAGES,
  PRODUCT_EXPIRY_SUCCESS_MESSAGES,
} from '@/features/product-expiry/constants/messages';
import { BatchAdjustmentType } from '@/features/product-expiry/types';
import type { ViewAdjustmentDialogProps } from '@/features/product-expiry/types';

export function ViewAdjustmentDialog({
  adjustment,
  subdomain,
  open,
  onOpenChange,
  readOnly = false,
  variant,
  batchQuantity,
}: ViewAdjustmentDialogProps) {
  const t = useTranslations('store.productExpiry');
  const tGlobal = useTranslations();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleApprove() {
    startTransition(async () => {
      const result = await approveBatchAdjustmentAction(subdomain, {
        adjustmentId: adjustment.id,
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

  const typeLabel: Record<BatchAdjustmentType, string> = {
    [BatchAdjustmentType.PERDIDA_TOTAL]: t('report.typePerdidaTotal'),
    [BatchAdjustmentType.RECLAMO_PROVEEDOR]: t('report.typeReclamoProveedor'),
    [BatchAdjustmentType.RENOVADO]: t('report.typeRenovado'),
    [BatchAdjustmentType.CARGA_ERRONEA]: t('report.typeCargaErronea'),
    [BatchAdjustmentType.CORRECCION_CANTIDAD]: t('report.typeCorreccionCantidad'),
  };

  const costAmount =
    adjustment.costAmount !== null ? Number(adjustment.costAmount) : null;

  const reportedAt = formatShortDate(adjustment.createdAt);
  const approvedAt = adjustment.approvedAt ? formatShortDate(adjustment.approvedAt) : null;
  // CORRECCION_CANTIDAD never closes the batch — the generic "approved" copy
  // ("este lote fue cerrado...") would be misleading here.
  const isApprovedCorrection = readOnly && adjustment.type === BatchAdjustmentType.CORRECCION_CANTIDAD;

  return (
    <Dialog open={open} onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardCheck className="size-5" />
            {variant === 'claim'
              ? t('viewAdjustment.dialogTitleClaim')
              : isApprovedCorrection
                ? t('correction.dialogTitleApproved')
                : readOnly
                  ? t('viewAdjustment.dialogTitleApproved')
                  : t('viewAdjustment.dialogTitle')}
          </DialogTitle>
          <DialogDescription>
            {variant === 'claim'
              ? t('viewAdjustment.dialogDescriptionClaim')
              : isApprovedCorrection
                ? t('correction.dialogDescriptionApproved')
                : readOnly
                  ? t('viewAdjustment.dialogDescriptionApproved')
                  : t('viewAdjustment.dialogDescription')}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-2">
          <div className="rounded-lg border bg-muted/40 p-4 flex flex-col gap-3">
            <Row label={t('viewAdjustment.typeLabel')}>
              <span className="font-medium">{typeLabel[adjustment.type]}</span>
            </Row>

            <Row label={t('viewAdjustment.reasonLabel')}>
              <span className="text-sm">{adjustment.reason}</span>
            </Row>

            {costAmount !== null && (
              <Row label={t('viewAdjustment.costAmountLabel')}>
                <span className="font-medium tabular-nums">
                  {formatCurrency(costAmount)}
                </span>
              </Row>
            )}

            {adjustment.type === BatchAdjustmentType.CORRECCION_CANTIDAD && batchQuantity !== undefined && (
              <Row label={t('correction.newQuantityLabel')}>
                <span className="font-medium tabular-nums">
                  {formatNumber(batchQuantity)}
                </span>
              </Row>
            )}

            <Row label={t('viewAdjustment.reportedAtLabel')}>
              <span className="text-sm text-muted-foreground">{reportedAt}</span>
            </Row>

            {readOnly && approvedAt && (
              <Row label={t('viewAdjustment.approvedAtLabel')}>
                <span className="text-sm text-muted-foreground">{approvedAt}</span>
              </Row>
            )}
          </div>
        </div>

        <DialogFooter>
          {readOnly ? (
            <Button
              type="button"
              variant="default"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              {t('viewAdjustment.cancel')}
            </Button>
          ) : (
            <CancelButton
              type="button"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
              label={t('viewAdjustment.cancel')}
            />
          )}
          {!readOnly && (
            <Button
              type="button"
              onClick={handleApprove}
              isLoading={isPending}
            >
              {t('viewAdjustment.approve')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}
