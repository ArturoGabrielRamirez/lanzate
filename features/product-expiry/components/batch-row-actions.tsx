'use client';

import { ClipboardCheck, ClipboardList, Flag, MoreHorizontal, PackageCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';


import { Button } from '@/features/global/components/button/button';
import { RenewalApprovalDialog } from '@/features/product-expiry/components/renewal-approval-dialog';
import { ReportBatchDialog } from '@/features/product-expiry/components/report-batch-dialog';
import { ResolveBatchHoldDialog } from '@/features/product-expiry/components/resolve-batch-hold-dialog';
import { ViewAdjustmentDialog } from '@/features/product-expiry/components/view-adjustment-dialog';
import type { BatchRowActionsProps } from '@/features/product-expiry/types';
import { BatchAdjustmentType } from '@/features/product-expiry/types';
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
  const [reportOpen, setReportOpen] = useState(false);
  const [adjustmentOpen, setAdjustmentOpen] = useState(false);
  const [resolveHoldOpen, setResolveHoldOpen] = useState(false);
  const [renewalOpen, setRenewalOpen] = useState(false);

  const isClosed = batch.quantity === 0;
  const isOnHold = batch.holdStatus === 'PENDING_CREDIT';
  const latestAdjustment = batch.adjustments?.[0] ?? null;
  const pendingAdjustment = latestAdjustment?.status === 'PENDING' ? latestAdjustment : null;
  const approvedAdjustment = latestAdjustment?.status === 'APPROVED' ? latestAdjustment : null;
  const isRenewal = pendingAdjustment?.type === BatchAdjustmentType.RENOVADO;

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
              <DropdownMenuItem onClick={() => setResolveHoldOpen(true)}>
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
                  <DropdownMenuItem
                    onClick={() => isRenewal ? setRenewalOpen(true) : setAdjustmentOpen(true)}
                  >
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

      {/* Pending non-renewal adjustment: view + approve */}
      {pendingAdjustment && !isRenewal && (
        <ViewAdjustmentDialog
          adjustment={pendingAdjustment}
          subdomain={subdomain}
          open={adjustmentOpen}
          onOpenChange={setAdjustmentOpen}
        />
      )}

      {/* Claim approved + batch on hold: view claim details */}
      {isOnHold && approvedAdjustment && (
        <ViewAdjustmentDialog
          adjustment={approvedAdjustment}
          subdomain={subdomain}
          open={adjustmentOpen}
          onOpenChange={setAdjustmentOpen}
          readOnly
          variant="claim"
        />
      )}

      {/* RENOVADO: renewal form dialog */}
      {pendingAdjustment && isRenewal && (
        <RenewalApprovalDialog
          adjustment={pendingAdjustment}
          batch={batch}
          subdomain={subdomain}
          open={renewalOpen}
          onOpenChange={setRenewalOpen}
        />
      )}

      {/* Resolve hold: partial credit dialog */}
      {isOnHold && (
        <ResolveBatchHoldDialog
          batch={batch}
          subdomain={subdomain}
          open={resolveHoldOpen}
          onOpenChange={setResolveHoldOpen}
        />
      )}
    </>
  );
}
