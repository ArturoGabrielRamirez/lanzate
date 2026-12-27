'use client';

import { ClipboardList } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/features/global/components/badge/badge';
import { Button } from '@/features/global/components/button/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { Text } from '@/features/global/components/typography/text/text';
import { formatShortDate } from '@/features/global/utils/date-formatting';
import { getBatchAdjustmentsByStoreAction } from '@/features/product-expiry/actions/get-batch-adjustments-by-store.action';
import { ProductNotSellableBadge } from '@/features/product-expiry/components/product-not-sellable-badge';
import { ReportRowActions } from '@/features/product-expiry/components/report-row-actions';
import { RECENT_REPORTS_COUNT } from '@/features/product-expiry/constants/defaults';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { BatchAdjustmentType } from '@/features/product-expiry/types';
import type { ReportBatchPricingContext } from '@/features/product-expiry/types';
import type { RecentReportRow, RecentReportsDialogProps } from '@/features/product-expiry/types/expiry-reports-ui.types';
import { reportStatusDisplay } from '@/features/product-expiry/utils/report-status';
import { Link } from '@/i18n/navigation';

/**
 * RecentReportsDialog - self-contained trigger + dialog showing the 5 most
 * recent BatchAdjustment reports across the whole store (mixing pending and
 * approved — a recent-activity view, not a pending queue). Each row reuses
 * ReportRowActions as-is: unlike the per-batch kebab (batch-row-actions.tsx),
 * there's no auto-closing menu wrapping these triggers, so the dialogs
 * ReportRowActions renders inline don't risk the open/close race that forced
 * useReportRowActions to exist in the first place — they can stack normally
 * on top of this dialog.
 */
export function RecentReportsDialog({ subdomain, isOwnerOrAdmin, pendingCount = 0 }: RecentReportsDialogProps) {
  const t = useTranslations('store.productExpiry');
  const tGlobal = useTranslations();
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [adjustments, setAdjustments] = useState<RecentReportRow[] | null>(null);

  useEffect(() => {
    if (!open) return;
    setIsLoading(true);
    getBatchAdjustmentsByStoreAction(subdomain, {
      page: '1',
      pageSize: String(RECENT_REPORTS_COUNT),
    }).then((result) => {
      setIsLoading(false);
      if (result.hasError || !result.payload) {
        toast.error(tGlobal(result.message ?? PRODUCT_EXPIRY_ERROR_MESSAGES.ACTION_FAILED));
        return;
      }
      setAdjustments(result.payload.adjustments);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, subdomain]);

  const typeLabel: Record<BatchAdjustmentType, string> = {
    [BatchAdjustmentType.PERDIDA_TOTAL]: t('report.typePerdidaTotal'),
    [BatchAdjustmentType.RECLAMO_PROVEEDOR]: t('report.typeReclamoProveedor'),
    [BatchAdjustmentType.RENOVADO]: t('report.typeRenovado'),
    [BatchAdjustmentType.CARGA_ERRONEA]: t('report.typeCargaErronea'),
    [BatchAdjustmentType.CORRECCION_CANTIDAD]: t('report.typeCorreccionCantidad'),
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="field"
        startIcon={<ClipboardList className="size-4" />}
        hideTextOnMobile
        badge={pendingCount}
        aria-label={t('recentReports.triggerLabel')}
        onClick={() => setOpen(true)}
      >
        {t('recentReports.triggerLabel')}
      </Button>

      <Dialog open={open} onOpenChange={setOpen} responsive="drawer-mobile">
        <DialogContent size="lg">
          <DialogHeader>
            <DialogTitle>
              {t('recentReports.dialogTitle')}
            </DialogTitle>
            <DialogDescription>{t('recentReports.dialogDescription')}</DialogDescription>
          </DialogHeader>

          <DialogBody>
          <div className="flex flex-col gap-2 py-2 max-h-[60dvh] overflow-y-auto">
            {isLoading && (
              <Text size="xs" align="center" className="py-6">{t('recentReports.loading')}</Text>
            )}

            {!isLoading && adjustments?.length === 0 && (
              <Text size="xs" align="center" className="py-6">{t('recentReports.empty')}</Text>
            )}

            {!isLoading && adjustments?.map((adjustment) => {
              const batchRef: ReportBatchPricingContext = {
                id: adjustment.batch.id,
                quantity: adjustment.batch.quantity,
                variant: adjustment.batch.variant
                  ? { cost: adjustment.batch.variant.cost, price: adjustment.batch.variant.price }
                  : null,
                product: {
                  variants: adjustment.batch.product.variants.map((v) => ({ cost: v.cost, price: v.price })),
                },
              };
              const reporterName = adjustment.reportedBy.displayName ?? adjustment.reportedBy.username;

              return (
                <div
                  key={adjustment.id}
                  className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm">{adjustment.batch.product.name}</span>
                      <ProductNotSellableBadge status={adjustment.batch.product.status} />
                      <Badge variant={reportStatusDisplay(adjustment).variant} size="sm">
                        {t(reportStatusDisplay(adjustment).labelKey)}
                      </Badge>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {typeLabel[adjustment.type]} · {adjustment.batch.branch.name}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {t('recentReports.reportedBy', { name: reporterName })} · {formatShortDate(adjustment.createdAt)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <ReportRowActions
                      adjustment={adjustment}
                      batch={batchRef}
                      subdomain={subdomain}
                      isOwnerOrAdmin={isOwnerOrAdmin}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <Link
            href={`/stores/${subdomain}/products/expiry/reports`}
            className="text-sm text-primary hover:underline underline-offset-2 self-center"
          >
            {t('recentReports.viewAllLink')}
          </Link>
          </DialogBody>
        </DialogContent>
      </Dialog>
    </>
  );
}
