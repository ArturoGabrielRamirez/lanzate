'use client';

import { useState } from 'react';

import { ClipboardCheck, Flag, MoreHorizontal } from 'lucide-react';
import { useTranslations } from 'next-intl';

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
  const [reportOpen, setReportOpen] = useState(false);
  const [adjustmentOpen, setAdjustmentOpen] = useState(false);

  const pendingAdjustment = batch.adjustments?.find((a) => a.status === 'PENDING') ?? null;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={t('table.actions')}
          >
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setReportOpen(true)}>
            <Flag className="size-4 mr-2" />
            {t('actions.report')}
          </DropdownMenuItem>

          {isOwnerOrAdmin && pendingAdjustment && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setAdjustmentOpen(true)}>
                <ClipboardCheck className="size-4 mr-2" />
                {t('actions.viewReport')}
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

      {pendingAdjustment && (
        <ViewAdjustmentDialog
          adjustment={pendingAdjustment}
          subdomain={subdomain}
          open={adjustmentOpen}
          onOpenChange={setAdjustmentOpen}
        />
      )}
    </>
  );
}
