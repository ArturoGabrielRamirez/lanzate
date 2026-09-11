'use client';

import { useTransition } from 'react';

import { ClipboardCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { formatCurrency } from '@/features/global/utils/format-currency';
import { approveBatchAdjustmentAction } from '@/features/product-expiry/actions/approve-batch-adjustment.action';
import {
  PRODUCT_EXPIRY_ERROR_MESSAGES,
  PRODUCT_EXPIRY_SUCCESS_MESSAGES,
} from '@/features/product-expiry/constants/messages';
import { BatchAdjustmentType } from '@/features/product-expiry/types';
import type { BatchAdjustment } from '@/features/product-expiry/types';
import { Button } from '@/features/global/components/button/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';

export interface ViewAdjustmentDialogProps {
  adjustment: BatchAdjustment;
  subdomain: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When true hides the approve button — used for already-approved adjustments */
  readOnly?: boolean;
  /** Override dialog title/description for on-hold supplier claims */
  variant?: 'claim';
}

export function ViewAdjustmentDialog({
  adjustment,
  subdomain,
  open,
  onOpenChange,
  readOnly = false,
  variant,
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
        toast.error(tGlobal(result.message ?? PRODUCT_EXPIRY_ERROR_MESSAGES.ACTION_FAILED));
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
  };

  const costAmount =
    adjustment.costAmount !== null ? Number(adjustment.costAmount) : null;

  const formatDate = (d: Date | string | null) =>
    d
      ? new Date(d as unknown as string).toLocaleDateString('es-AR', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        })
      : null;

  const reportedAt = formatDate(adjustment.createdAt);
  const approvedAt = formatDate(adjustment.approvedAt ?? null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardCheck className="size-5" />
            {variant === 'claim'
              ? t('viewAdjustment.dialogTitleClaim')
              : readOnly
                ? t('viewAdjustment.dialogTitleApproved')
                : t('viewAdjustment.dialogTitle')}
          </DialogTitle>
          <DialogDescription>
            {variant === 'claim'
              ? t('viewAdjustment.dialogDescriptionClaim')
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
          <Button
            type="button"
            variant={readOnly ? 'default' : 'ghost'}
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            {t('viewAdjustment.cancel')}
          </Button>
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
