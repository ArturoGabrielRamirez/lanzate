'use client';

/**
 * ReportBatchDialog Component
 *
 * Dialog (desktop) / Drawer (mobile) for reporting a batch for management review.
 * Supports four adjustment types:
 * - PERDIDA_TOTAL: total loss, requires costAmount
 * - RECLAMO_PROVEEDOR: supplier claim
 * - RENOVADO: renewed batch
 * - CARGA_ERRONEA: entry error, no financial impact, costAmount hidden
 */

import { AlertTriangle } from 'lucide-react';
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
import { SelectField } from '@/features/global/components/form/select-field';
import { formatCurrency, formatNumber } from '@/features/global/utils/format-currency';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { reportBatchForReviewAction } from '@/features/product-expiry/actions/report-batch-for-review.action';
import { updateBatchAdjustmentReportAction } from '@/features/product-expiry/actions/update-batch-adjustment-report.action';
import { CloseReportButton } from '@/features/product-expiry/components/close-report-button';
import { REPORT_TYPE_DESCRIPTION_KEYS } from '@/features/product-expiry/constants/defaults';
import { PRODUCT_EXPIRY_ERROR_MESSAGES, PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import { useExpiryPermissions } from '@/features/product-expiry/hooks/use-expiry-permissions';
import { BatchAdjustmentType } from '@/features/product-expiry/types';
import type { ReportBatchDialogProps } from '@/features/product-expiry/types';
import { Input } from '@/features/shadcn/components/ui/input';
import { Label } from '@/features/shadcn/components/ui/label';
import { Textarea } from '@/features/shadcn/components/ui/textarea';
import { useRouter } from '@/i18n/navigation';

export function ReportBatchDialog({
  batch,
  subdomain,
  open,
  onOpenChange,
  existingAdjustment,
}: ReportBatchDialogProps) {
  const t = useTranslations('store.productExpiry');
  const tGlobal = useTranslations();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const { currentUserId } = useExpiryPermissions();

  // Only who filed the report can take it back (the server says so too: REPORT_NOT_YOURS). Anyone
  // else who wants it closed asks an approver to reject it.
  const canWithdraw = !!existingAdjustment && !!currentUserId && existingAdjustment.reportedById === currentUserId;

  // Pre-compute suggested loss amount: quantity × cost (falls back to sale price,
  // then to the product's first variant if no specific variant is linked to this batch)
  const pricingSource = batch.variant ?? batch.product.variants?.[0] ?? null;
  const unitValue = Number(pricingSource?.cost ?? pricingSource?.price ?? 0);
  const suggestedAmount = batch.quantity * unitValue;
  const formatAmount = (n: number) =>
    n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const suggestedAmountStr = suggestedAmount > 0 ? formatAmount(suggestedAmount) : '';

  // A new report starts with no type: a pending report of most types takes the lot out of sale at
  // once (lot-under-review.ts), so the person has to pick one on purpose, not send the first option
  const [type, setType] = useState<BatchAdjustmentType | null>(null);
  const [reason, setReason] = useState('');
  const [costAmount, setCostAmount] = useState(suggestedAmountStr);

  // When the dialog opens, seed form with existing adjustment data if editing
  useEffect(() => {
    if (!open) return;
    if (existingAdjustment) {
      setType(existingAdjustment.type as BatchAdjustmentType);
      setReason(existingAdjustment.reason ?? '');
      const existing = existingAdjustment.costAmount !== null
        ? formatAmount(Number(existingAdjustment.costAmount))
        : suggestedAmountStr;
      setCostAmount(existing);
    } else {
      setType(null);
      setReason('');
      setCostAmount(suggestedAmountStr);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // costAmount is only shown for PERDIDA_TOTAL — CARGA_ERRONEA has no financial impact
  const showCostAmount = type === BatchAdjustmentType.PERDIDA_TOTAL;

  // Parse es-AR formatted string (e.g. "1.000.000,50") to number
  function parseCostAmount(value: string): number {
    return parseFloat(value.replace(/\./g, '').replace(',', '.'));
  }

  function handleTypeChange(newType: BatchAdjustmentType) {
    setType(newType);
    if (newType === BatchAdjustmentType.PERDIDA_TOTAL && costAmount === '') {
      setCostAmount(suggestedAmountStr);
    }
  }

  function handleSubmit() {
    if (!type) {
      toast.error(t('report.typeRequired'));
      return;
    }

    if (reason.trim().length < 5) {
      toast.error(t('report.reasonTooShort'));
      return;
    }

    const parsedCost = parseCostAmount(costAmount);
    if (showCostAmount && (costAmount === '' || isNaN(parsedCost) || parsedCost <= 0)) {
      toast.error(t('report.costAmountRequired'));
      return;
    }

    startTransition(async () => {
      const result = existingAdjustment
        ? await updateBatchAdjustmentReportAction(subdomain, {
            adjustmentId: existingAdjustment.id,
            type,
            reason: reason.trim(),
            costAmount: showCostAmount ? parsedCost : null,
          })
        : await reportBatchForReviewAction(subdomain, {
            batchId: batch.id,
            type,
            reason: reason.trim(),
            costAmount: showCostAmount ? parsedCost : null,
          });

      if (result.hasError) {
        // With its values: "hay N unidades apartadas por los pedidos …" needs them (A8)
        toast.error(
          translateMessageKey(result.message, tGlobal, tGlobal(PRODUCT_EXPIRY_ERROR_MESSAGES.ACTION_FAILED), result.messageValues),
        );
        return;
      }

      if (existingAdjustment) {
        toast.success(tGlobal(PRODUCT_EXPIRY_SUCCESS_MESSAGES.BATCH_ADJUSTMENT_UPDATED));
      } else {
        // A new report: say where it went, and one tap to it
        toast.success(tGlobal(PRODUCT_EXPIRY_SUCCESS_MESSAGES.BATCH_REPORTED), {
          action: {
            label: t('report.viewReports'),
            onClick: () => router.push(`/stores/${subdomain}/products/expiry/reports?status=PENDING`),
          },
        });
      }
      setReason('');
      setCostAmount('');
      setType(null);
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="size-5" />
            {existingAdjustment ? t('report.dialogTitleEdit') : t('report.dialogTitle')}
          </DialogTitle>
          <DialogDescription>
            {existingAdjustment ? t('report.dialogDescriptionEdit') : t('report.dialogDescription')}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>

          <div className="flex flex-col gap-4 py-2">
            {/* Adjustment type */}
            <div className="flex flex-col gap-1.5">
              <SelectField
                label={t('report.typeLabel')}
                value={type ?? ''}
                placeholder={t('report.typePlaceholder')}
                onChange={(value) => handleTypeChange(value as BatchAdjustmentType)}
                options={[
                  { value: BatchAdjustmentType.PERDIDA_TOTAL, label: t('report.typePerdidaTotal') },
                  { value: BatchAdjustmentType.RECLAMO_PROVEEDOR, label: t('report.typeReclamoProveedor') },
                  { value: BatchAdjustmentType.RENOVADO, label: t('report.typeRenovado') },
                  { value: BatchAdjustmentType.CARGA_ERRONEA, label: t('report.typeCargaErronea') },
                  { value: BatchAdjustmentType.CORRECCION_CANTIDAD, label: t('report.typeCorreccionCantidad') },
                ]}
                disabled={isPending}
              />
              {/* What approving this type does, so nobody has to guess the consequence of the one they pick */}
              {type && (
                <p className="text-xs text-muted-foreground">
                  {t(REPORT_TYPE_DESCRIPTION_KEYS[type] as Parameters<typeof t>[0])}
                </p>
              )}
            </div>

            {/* Reason */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="report-reason">{t('report.reasonLabel')}</Label>
              <Textarea
                id="report-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={t('report.reasonPlaceholder')}
                disabled={isPending}
                rows={3}
              />
            </div>

            {/* Cost amount — only shown for PERDIDA_TOTAL */}
            {showCostAmount && (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="report-cost">{t('report.costAmountLabel')}</Label>
                <Input
                  id="report-cost"
                  type="text"
                  inputMode="decimal"
                  value={costAmount}
                  onChange={(e) => setCostAmount(e.target.value)}
                  placeholder="0,00"
                  disabled={isPending}
                />
                {suggestedAmount > 0 && (
                  <p className="text-xs text-muted-foreground">
                    {t('report.costAmountHint', {
                      qty: formatNumber(batch.quantity),
                      price: formatCurrency(unitValue),
                      total: formatCurrency(suggestedAmount),
                    })}
                  </p>
                )}
              </div>
            )}
          </div>

          <DialogFooter>
            <CancelButton
              type="button"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
              label={t('report.cancel')}
            />
            {existingAdjustment && canWithdraw && (
              <CloseReportButton
                adjustmentId={existingAdjustment.id}
                subdomain={subdomain}
                mode="withdraw"
                disabled={isPending}
                onClosed={() => onOpenChange(false)}
              />
            )}
            <Button
              type="button"
              onClick={handleSubmit}
              isLoading={isPending}
              disabled={!type}
            >
              {t('report.submit')}
            </Button>
          </DialogFooter>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
