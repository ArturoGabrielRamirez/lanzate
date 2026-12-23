'use client';

import { ClipboardList, Eye, Flag, History, MoreHorizontal, PackageCheck, Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';


import { Button } from '@/features/global/components/button/button';
import { ROW_ACTION_BUTTON_SIZE, ROW_ACTION_BUTTON_VARIANT } from '@/features/global/constants/row-actions.constants';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import { ReportBatchDialog } from '@/features/product-expiry/components/report-batch-dialog';
import { ResolveBatchHoldDialog } from '@/features/product-expiry/components/resolve-batch-hold-dialog';
import { ViewAdjustmentDialog } from '@/features/product-expiry/components/view-adjustment-dialog';
import { useReportRowActions } from '@/features/product-expiry/hooks';
import { useExpiryPermissions } from '@/features/product-expiry/hooks/use-expiry-permissions';
import type { BatchRowActionsProps, ReportBatchPricingContext } from '@/features/product-expiry/types';
import { getBatchReportState } from '@/features/product-expiry/utils/get-batch-report-state';
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerItem,
  DropDrawerSeparator,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer';
import { Link } from '@/i18n/navigation';

/**
 * The actions of a batch row, in every place a batch is listed (the expiry page, the batches tab
 * of a product), on a computer and on a phone.
 *
 * What the person can do with the batch is a button in the row, not an item of the menu: "Reportar"
 * on every active batch with no report pending (a loud one when it expired or is about to, a quiet
 * one otherwise: a report also covers an entry error, a quantity correction or a supplier claim,
 * which have nothing to do with the date), "Revisar y aprobar" for who can approve a report that is
 * waiting. Desktop shows the remaining actions as separate icon buttons; mobile keeps them in
 * the ⋯ bottom sheet and draws the sheet only when it is not empty. Each action is offered only
 * to who can do it (see `useExpiryPermissions`).
 */
export function BatchRowActions({
  batch,
  subdomain,
  isOwnerOrAdmin,
}: BatchRowActionsProps) {
  const t = useTranslations('store.productExpiry');
  const isMobile = useIsMobile();
  const { canReport } = useExpiryPermissions();
  const [reportOpen, setReportOpen] = useState(false);
  const [adjustmentOpen, setAdjustmentOpen] = useState(false);
  const [resolveHoldOpen, setResolveHoldOpen] = useState(false);

  const { isClosed, isOnHold, latest: latestAdjustment, pending: pendingAdjustment, approved: approvedAdjustment, needsAttention } =
    getBatchReportState(batch);

  // ReportBatchDialog/RenewalApprovalDialog/CorrectionApprovalDialog take a
  // plain-number pricing shape (see ReportBatchPricingContext). `batch` here
  // is a prop that already crossed a server→client boundary (this component
  // is 'use client'), so `variant.price`/`cost` are no longer real Decimal
  // instances by this point — same reason the pre-existing code in
  // report-batch-dialog.tsx always used `Number(...)` coercion instead of
  // `.toNumber()`. Only a 'use server' action body (still fully server-side)
  // can safely call `.toNumber()` on a fresh Prisma Decimal — see
  // get-batch-adjustments-by-store.action.ts.
  const pricingContext: ReportBatchPricingContext = {
    id: batch.id,
    quantity: batch.quantity,
    variant: batch.variant
      ? { cost: batch.variant.cost != null ? Number(batch.variant.cost) : null, price: Number(batch.variant.price) }
      : null,
    product: {
      variants: batch.product.variants.map((v) => ({
        cost: v.cost != null ? Number(v.cost) : null,
        price: Number(v.price),
      })),
    },
  };

  // Closed batches only ever dispatch off an approved adjustment (matches
  // the original behavior: a closed batch with a stray PENDING adjustment —
  // not expected in practice — shows no report action, same as before this
  // hook existed). Active batches dispatch off whatever is latest, pending
  // or approved.
  //
  // IMPORTANT: this hook's `dialogs` must be rendered OUTSIDE <DropDrawer>
  // (see the return below) — DropDrawerContent unmounts its children on
  // close, which would destroy the dialog's own open state mid-flight
  // (opens and instantly closes), and a dialog nested inside it also leaks
  // its own closing click up through the DropDrawer into this row's
  // expand/collapse handler.
  const { isPending, isApproved, isRejected, openEdit, openReview, openViewApproved, dialogs } = useReportRowActions({
    adjustment: isClosed ? approvedAdjustment : latestAdjustment,
    batch: pricingContext,
    subdomain,
  });

  // What the person does next, as a button in the row
  const showReviewButton = !isClosed && !isOnHold && isPending && isOwnerOrAdmin;
  const showReportButton = canReport && !isClosed && !isOnHold && !pendingAdjustment;

  // The menu: what is left once the button took the main action
  const showClaimApproved = !isClosed && isOnHold && !!approvedAdjustment;
  const showResolveHold = !isClosed && isOnHold && isOwnerOrAdmin;
  const showEditReport = !isClosed && !isOnHold && isPending && canReport;
  const showViewApproved = !isOnHold && (isApproved || isRejected);
  const showHistory = !!latestAdjustment;
  const hasMenu =
    showClaimApproved || showResolveHold || showEditReport || showViewApproved || showHistory;

  const canOpenReportDialog = !isClosed && !isOnHold && !pendingAdjustment && canReport;

  // Nothing to offer this user for this batch: no empty menu, no empty row
  if (!showReviewButton && !showReportButton && !hasMenu) return null;

  return (
    <>
      <div className="flex items-center justify-end gap-2 max-md:w-full">
        {showReviewButton && (
          <Button size="sm" startIcon={<Eye className="size-4" />} onClick={openReview} className="max-md:flex-1">
            {t('actions.viewReport')}
          </Button>
        )}
        {showReportButton && (
          <Button
            size="sm"
            variant={needsAttention ? 'default' : 'outline'}
            startIcon={<Flag className="size-4" />}
            onClick={() => setReportOpen(true)}
            className="max-md:flex-1"
          >
            {t('actions.report')}
          </Button>
        )}

        {isMobile && hasMenu && (
          <DropDrawer>
            <DropDrawerTrigger asChild>
              <Button size={ROW_ACTION_BUTTON_SIZE} variant={ROW_ACTION_BUTTON_VARIANT} aria-label={t('table.actions')} tooltip={t('table.actions')}>
                <MoreHorizontal className="size-4" />
              </Button>
            </DropDrawerTrigger>
            <DropDrawerContent title={t('actions.batchMenuTitle')} description={t('actions.batchMenuDescription')}>
              {/* Lote en espera de crédito del proveedor */}
              {showClaimApproved && (
                <DropDrawerItem onClick={() => setAdjustmentOpen(true)}>
                  <ClipboardList className="size-4 mr-2" />
                  {t('actions.viewClaimApproved')}
                </DropDrawerItem>
              )}
              {showResolveHold && (
                <>
                  <DropDrawerSeparator />
                  <DropDrawerItem onClick={() => setResolveHoldOpen(true)}>
                    <PackageCheck className="size-4 mr-2" />
                    {t('actions.resolveHold')}
                  </DropDrawerItem>
                </>
              )}

              {/* Sin hold: dispatch del ajuste pendiente/aprobado más reciente */}
              {showEditReport && (
                <DropDrawerItem onClick={openEdit}>
                  <Pencil className="size-4 mr-2" />
                  {t('actions.editReport')}
                </DropDrawerItem>
              )}
              {showViewApproved && (
                <DropDrawerItem onClick={openViewApproved}>
                  <Eye className="size-4 mr-2" />
                  {t(isRejected ? 'actions.viewRejected' : 'actions.viewApproved')}
                </DropDrawerItem>
              )}

              {showHistory && (
                <>
                  <DropDrawerSeparator />
                  <DropDrawerItem asChild>
                    <Link href={`/stores/${subdomain}/products/expiry/reports?batchId=${batch.id}`}>
                      <History className="size-4 mr-2" />
                      {t('actions.viewBatchHistory')}
                    </Link>
                  </DropDrawerItem>
                </>
              )}
            </DropDrawerContent>
          </DropDrawer>
        )}
        {!isMobile && showClaimApproved && (
          <Button
            size={ROW_ACTION_BUTTON_SIZE}
            variant={ROW_ACTION_BUTTON_VARIANT}
            aria-label={t('actions.viewClaimApproved')}
            tooltip={t('actions.viewClaimApproved')}
            onClick={() => setAdjustmentOpen(true)}
          >
            <ClipboardList className="size-4" />
          </Button>
        )}
        {!isMobile && showResolveHold && (
          <Button
            size={ROW_ACTION_BUTTON_SIZE}
            variant={ROW_ACTION_BUTTON_VARIANT}
            aria-label={t('actions.resolveHold')}
            tooltip={t('actions.resolveHold')}
            onClick={() => setResolveHoldOpen(true)}
          >
            <PackageCheck className="size-4" />
          </Button>
        )}
        {!isMobile && showEditReport && (
          <Button
            size={ROW_ACTION_BUTTON_SIZE}
            variant={ROW_ACTION_BUTTON_VARIANT}
            aria-label={t('actions.editReport')}
            tooltip={t('actions.editReport')}
            onClick={openEdit}
          >
            <Pencil className="size-4" />
          </Button>
        )}
        {!isMobile && showViewApproved && (
          <Button
            size={ROW_ACTION_BUTTON_SIZE}
            variant={ROW_ACTION_BUTTON_VARIANT}
            aria-label={t(isRejected ? 'actions.viewRejected' : 'actions.viewApproved')}
            tooltip={t(isRejected ? 'actions.viewRejected' : 'actions.viewApproved')}
            onClick={openViewApproved}
          >
            <Eye className="size-4" />
          </Button>
        )}
        {!isMobile && showHistory && (
          <Button
            asChild
            size={ROW_ACTION_BUTTON_SIZE}
            variant={ROW_ACTION_BUTTON_VARIANT}
            aria-label={t('actions.viewBatchHistory')}
            tooltip={t('actions.viewBatchHistory')}
          >
            <Link href={`/stores/${subdomain}/products/expiry/reports?batchId=${batch.id}`}>
              <History className="size-4" />
            </Link>
          </Button>
        )}
      </div>

      {dialogs}

      {canOpenReportDialog && (
        <ReportBatchDialog
          batch={pricingContext}
          subdomain={subdomain}
          open={reportOpen}
          onOpenChange={setReportOpen}
        />
      )}

      {/* Claim approved + batch on hold: view claim details */}
      {!isClosed && isOnHold && approvedAdjustment && (
        <ViewAdjustmentDialog
          adjustment={approvedAdjustment}
          subdomain={subdomain}
          open={adjustmentOpen}
          onOpenChange={setAdjustmentOpen}
          readOnly
          variant="claim"
        />
      )}

      {/* Resolve hold: partial credit dialog */}
      {!isClosed && isOnHold && (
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
