'use client';

import { useState, useTransition } from 'react';

import { ClipboardCheck, ClipboardList, Flag, MoreHorizontal, PackageCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { resolveBatchHoldAction } from '@/features/product-expiry/actions/resolve-batch-hold.action';
import { PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';

import { ReportBatchDialog } from '@/features/product-expiry/components/report-batch-dialog';
import { ViewAdjustmentDialog } from '@/features/product-expiry/components/view-adjustment-dialog';
import type { BatchRowActionsProps } from '@/features/product-expiry/types';
import { Button } from '@/features/global/components/button/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/features/shadcn/components/ui/dropdown-menu';

export function BatchRowActions({
  batch,
  storeId,
  subdomain,
  isOwnerOrAdmin,
}: BatchRowActionsProps) {
  const t = useTranslations('store.productExpiry');
  const tGlobal = useTranslations();
  const router = useRouter();
  const [reportOpen, setReportOpen] = useState(false);
  const [adjustmentOpen, setAdjustmentOpen] = useState(false);
  const [isResolvingHold, startResolveHold] = useTransition();

  function handleResolveHold() {
    startResolveHold(async () => {
      const result = await resolveBatchHoldAction(subdomain, { batchId: batch.id });
      if (result.hasError) {
        toast.error(tGlobal(result.message as string));
        return;
      }
      toast.success(tGlobal(PRODUCT_EXPIRY_SUCCESS_MESSAGES.BATCH_HOLD_RESOLVED));
      router.refresh();
    });
  }

  const isClosed = batch.quantity === 0;
  const isOnHold = batch.holdStatus === 'PENDING_CREDIT';
  const latestAdjustment = batch.adjustments?.[0] ?? null;
  const pendingAdjustment = latestAdjustment?.status === 'PENDING' ? latestAdjustment : null;
  const approvedAdjustment = latestAdjustment?.status === 'APPROVED' ? latestAdjustment : null;

  // Closed batches show approved adjustment detail only
  if (isClosed) {
    return (
      <>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="icon-xs" variant="ghost" aria-label={t('table.actions')}>
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {approvedAdjustment ? (
              <DropdownMenuItem onClick={() => setAdjustmentOpen(true)}>
                <ClipboardList className="size-4 mr-2" />
                {t('actions.viewApproved')}
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem disabled>
                <ClipboardList className="size-4 mr-2" />
                {t('actions.noPendingReport')}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        {approvedAdjustment && (
          <ViewAdjustmentDialog
            adjustment={approvedAdjustment}
            subdomain={subdomain}
            open={adjustmentOpen}
            onOpenChange={setAdjustmentOpen}
            readOnly
          />
        )}
      </>
    );
  }

  // Active batches
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon-xs" variant="ghost" aria-label={t('table.actions')}>
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {/* Lote en espera de crédito del proveedor */}
          {isOnHold && approvedAdjustment && (
            <DropdownMenuItem onClick={() => setAdjustmentOpen(true)}>
              <ClipboardList className="size-4 mr-2" />
              {t('actions.viewClaimApproved')}
            </DropdownMenuItem>
          )}
          {isOnHold && isOwnerOrAdmin && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={handleResolveHold}
                disabled={isResolvingHold}
              >
                <PackageCheck className="size-4 mr-2" />
                {t('actions.resolveHold')}
              </DropdownMenuItem>
            </>
          )}

          {/* Sin hold: flujo normal de reporte / edición */}
          {!isOnHold && !pendingAdjustment && (
            <DropdownMenuItem onClick={() => setReportOpen(true)}>
              <Flag className="size-4 mr-2" />
              {t('actions.report')}
            </DropdownMenuItem>
          )}

          {!isOnHold && pendingAdjustment && (
            <>
              <DropdownMenuItem onClick={() => setReportOpen(true)}>
                <Flag className="size-4 mr-2" />
                {t('actions.editReport')}
              </DropdownMenuItem>
              {isOwnerOrAdmin && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setAdjustmentOpen(true)}>
                    <ClipboardCheck className="size-4 mr-2" />
                    {t('actions.viewReport')}
                  </DropdownMenuItem>
                </>
              )}
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {!isOnHold && (
        <ReportBatchDialog
          batch={batch}
          subdomain={subdomain}
          open={reportOpen}
          onOpenChange={setReportOpen}
          existingAdjustment={pendingAdjustment}
        />
      )}

      {(pendingAdjustment || (isOnHold && approvedAdjustment)) && (
        <ViewAdjustmentDialog
          adjustment={(pendingAdjustment ?? approvedAdjustment)!}
          subdomain={subdomain}
          open={adjustmentOpen}
          onOpenChange={setAdjustmentOpen}
          readOnly={isOnHold}
          variant={isOnHold ? 'claim' : undefined}
        />
      )}
    </>
  );
}
