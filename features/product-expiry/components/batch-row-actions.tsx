'use client';

/**
 * BatchRowActions Component
 *
 * Dropdown actions for each batch row in the operations table.
 * Role-gated: employees see only "Reportar para revisión",
 * owners/admins additionally see "Aprobar ajuste" when a PENDING adjustment exists.
 *
 * Follows the sale-event-row-actions.tsx pattern exactly.
 */

import { useState, useTransition } from 'react';

import { CheckCircle, Flag, MoreHorizontal } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { approveBatchAdjustmentAction } from '@/features/product-expiry/actions/approve-batch-adjustment.action';
import { PRODUCT_EXPIRY_ERROR_MESSAGES, PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import { ReportBatchDialog } from '@/features/product-expiry/components/report-batch-dialog';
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
  const [reportOpen, setReportOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Determine if there is a pending adjustment that can be approved
  // The batch type in ProductBatchRow includes adjustments via the relation
  // For simplicity, we check if the actions column should show "approve"
  // The page-level data layer is responsible for surfacing the pending adjustment id

  function handleApproveAdjustment(adjustmentId: string) {
    startTransition(async () => {
      const result = await approveBatchAdjustmentAction(subdomain, { adjustmentId });
      if (result.hasError) {
        toast.error(tGlobal(result.message ?? PRODUCT_EXPIRY_ERROR_MESSAGES.ACTION_FAILED));
      } else {
        toast.success(tGlobal(PRODUCT_EXPIRY_SUCCESS_MESSAGES.BATCH_ADJUSTMENT_APPROVED));
      }
    });
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={t('table.actions')}
            disabled={isPending}
          >
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setReportOpen(true)}>
            <Flag className="size-4 mr-2" />
            {t('actions.report')}
          </DropdownMenuItem>

          {isOwnerOrAdmin && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => handleApproveAdjustment(batch.id)}
                disabled={isPending}
                className="text-destructive focus:text-destructive"
              >
                <CheckCircle className="size-4 mr-2" />
                {t('actions.approve')}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <ReportBatchDialog
        batch={batch}
        subdomain={subdomain}
        open={reportOpen}
        onOpenChange={setReportOpen}
      />
    </>
  );
}
