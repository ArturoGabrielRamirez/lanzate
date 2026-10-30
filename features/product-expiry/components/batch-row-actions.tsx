'use client';

import { ClipboardCheck, ClipboardList, Flag, History, MoreHorizontal, PackageCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';


import { Button } from '@/features/global/components/button/button';
import { ReportBatchDialog } from '@/features/product-expiry/components/report-batch-dialog';
import { ResolveBatchHoldDialog } from '@/features/product-expiry/components/resolve-batch-hold-dialog';
import { ViewAdjustmentDialog } from '@/features/product-expiry/components/view-adjustment-dialog';
import { useReportRowActions } from '@/features/product-expiry/hooks';
import type { BatchRowActionsProps, ReportBatchPricingContext } from '@/features/product-expiry/types';
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerItem,
  DropDrawerSeparator,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer';
import { Link } from '@/i18n/navigation';

export function BatchRowActions({
  batch,
  subdomain,
  isOwnerOrAdmin,
}: BatchRowActionsProps) {
  const t = useTranslations('store.productExpiry');
  const [reportOpen, setReportOpen] = useState(false);
  const [adjustmentOpen, setAdjustmentOpen] = useState(false);
  const [resolveHoldOpen, setResolveHoldOpen] = useState(false);

  const isClosed = batch.quantity === 0;
  const isOnHold = batch.holdStatus === 'PENDING_CREDIT';
  const latestAdjustment = batch.adjustments?.[0] ?? null;
  const pendingAdjustment = latestAdjustment?.status === 'PENDING' ? latestAdjustment : null;
  const approvedAdjustment = latestAdjustment?.status === 'APPROVED' ? latestAdjustment : null;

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
  // not expected in practice — still shows the "no report" fallback below,
  // same as before this hook existed). Active batches dispatch off whatever
  // is latest, pending or approved.
  //
  // IMPORTANT: this hook's `dialogs` must be rendered OUTSIDE <DropDrawer>
  // (see both returns below) — DropDrawerContent unmounts its children on
  // close, which would destroy the dialog's own open state mid-flight
  // (opens and instantly closes), and a dialog nested inside it also leaks
  // its own closing click up through the DropDrawer into this row's
  // expand/collapse handler.
  const { isPending, isApproved, isRejected, openEdit, openReview, openViewApproved, dialogs } = useReportRowActions({
    adjustment: isClosed ? approvedAdjustment : latestAdjustment,
    batch: pricingContext,
    subdomain,
  });

  // Closed batches show approved adjustment detail only
  if (isClosed) {
    return (
      <>
        <DropDrawer>
          <DropDrawerTrigger asChild>
            <Button size="icon-xs" variant="ghost" aria-label={t('table.actions')}>
              <MoreHorizontal className="size-4" />
            </Button>
          </DropDrawerTrigger>
          <DropDrawerContent>
            {approvedAdjustment ? (
              <DropDrawerItem onClick={openViewApproved}>
                <ClipboardList className="size-4 mr-2" />
                {t('actions.viewApproved')}
              </DropDrawerItem>
            ) : (
              <DropDrawerItem disabled>
                <ClipboardList className="size-4 mr-2" />
                {t('actions.noPendingReport')}
              </DropDrawerItem>
            )}
            {latestAdjustment && (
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

        {dialogs}
      </>
    );
  }

  // Active batches
  return (
    <>
      <DropDrawer>
        <DropDrawerTrigger asChild>
          <Button size="icon-xs" variant="ghost" aria-label={t('table.actions')}>
            <MoreHorizontal className="size-4" />
          </Button>
        </DropDrawerTrigger>
        <DropDrawerContent>
          {/* Lote en espera de crédito del proveedor */}
          {isOnHold && approvedAdjustment && (
            <DropDrawerItem onClick={() => setAdjustmentOpen(true)}>
              <ClipboardList className="size-4 mr-2" />
              {t('actions.viewClaimApproved')}
            </DropDrawerItem>
          )}
          {isOnHold && isOwnerOrAdmin && (
            <>
              <DropDrawerSeparator />
              <DropDrawerItem onClick={() => setResolveHoldOpen(true)}>
                <PackageCheck className="size-4 mr-2" />
                {t('actions.resolveHold')}
              </DropDrawerItem>
            </>
          )}

          {/* Sin hold: dispatch del ajuste pendiente/aprobado más reciente */}
          {!isOnHold && isPending && (
            <DropDrawerItem onClick={openEdit}>
              <Flag className="size-4 mr-2" />
              {t('actions.editReport')}
            </DropDrawerItem>
          )}
          {!isOnHold && isPending && isOwnerOrAdmin && (
            <>
              <DropDrawerSeparator />
              <DropDrawerItem onClick={openReview}>
                <ClipboardCheck className="size-4 mr-2" />
                {t('actions.viewReport')}
              </DropDrawerItem>
            </>
          )}
          {!isOnHold && (isApproved || isRejected) && (
            <DropDrawerItem onClick={openViewApproved}>
              <ClipboardList className="size-4 mr-2" />
              {t(isRejected ? 'actions.viewRejected' : 'actions.viewApproved')}
            </DropDrawerItem>
          )}

          {/* Sin hold y sin reporte pendiente: alta de un reporte nuevo */}
          {!isOnHold && !pendingAdjustment && (
            <DropDrawerItem onClick={() => setReportOpen(true)}>
              <Flag className="size-4 mr-2" />
              {t('actions.report')}
            </DropDrawerItem>
          )}

          {latestAdjustment && (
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

      {dialogs}

      {!isOnHold && !pendingAdjustment && (
        <ReportBatchDialog
          batch={pricingContext}
          subdomain={subdomain}
          open={reportOpen}
          onOpenChange={setReportOpen}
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
