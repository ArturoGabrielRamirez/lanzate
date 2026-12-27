'use client';

import { useState } from 'react';

import { CorrectionApprovalDialog } from '@/features/product-expiry/components/correction-approval-dialog';
import { RenewalApprovalDialog } from '@/features/product-expiry/components/renewal-approval-dialog';
import { ReportBatchDialog } from '@/features/product-expiry/components/report-batch-dialog';
import { ViewAdjustmentDialog } from '@/features/product-expiry/components/view-adjustment-dialog';
import type { UseReportRowActionsParams, UseReportRowActionsResult } from '@/features/product-expiry/types';
import { BatchAdjustmentType } from '@/features/product-expiry/types';

/**
 * useReportRowActions - the "which dialog opens for this adjustment" switch,
 * as a hook so its dialog JSX can be rendered independently of wherever the
 * trigger (menu item or button) lives. Call sites that trigger from inside a
 * menu/dropdown (BatchRowActions) MUST render the returned `dialogs` outside
 * that menu's content — see UseReportRowActionsResult.dialogs.
 */
export function useReportRowActions({
  adjustment,
  batch,
  subdomain,
}: UseReportRowActionsParams): UseReportRowActionsResult {
  const [editOpen, setEditOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [viewApprovedOpen, setViewApprovedOpen] = useState(false);

  const isPending = adjustment?.status === 'PENDING';
  const isApproved = adjustment?.status === 'APPROVED';
  // Rejected or withdrawn (bloque 4): opens read-only, like an approved one
  const isRejected = adjustment?.status === 'REJECTED';
  const isRenewal = adjustment?.type === BatchAdjustmentType.RENOVADO;
  const isCorrection = adjustment?.type === BatchAdjustmentType.CORRECCION_CANTIDAD;

  const dialogs = adjustment ? (
    <>
      {isPending && (
        <ReportBatchDialog
          batch={batch}
          subdomain={subdomain}
          open={editOpen}
          onOpenChange={setEditOpen}
          existingAdjustment={adjustment}
        />
      )}

      {isPending && !isRenewal && !isCorrection && (
        <ViewAdjustmentDialog
          adjustment={adjustment}
          subdomain={subdomain}
          open={reviewOpen}
          onOpenChange={setReviewOpen}
        />
      )}
      {isPending && isRenewal && (
        <RenewalApprovalDialog
          adjustment={adjustment}
          batch={batch}
          subdomain={subdomain}
          open={reviewOpen}
          onOpenChange={setReviewOpen}
        />
      )}
      {isPending && isCorrection && (
        <CorrectionApprovalDialog
          adjustment={adjustment}
          batch={batch}
          subdomain={subdomain}
          open={reviewOpen}
          onOpenChange={setReviewOpen}
        />
      )}

      {(isApproved || isRejected) && (
        <ViewAdjustmentDialog
          adjustment={adjustment}
          subdomain={subdomain}
          open={viewApprovedOpen}
          onOpenChange={setViewApprovedOpen}
          readOnly
          batchQuantity={batch.quantity}
        />
      )}
    </>
  ) : null;

  return {
    isPending,
    isApproved,
    isRejected,
    openEdit: () => setEditOpen(true),
    openView: () => (isPending ? setReviewOpen(true) : setViewApprovedOpen(true)),
    openReview: () => setReviewOpen(true),
    openViewApproved: () => setViewApprovedOpen(true),
    dialogs,
  };
}
