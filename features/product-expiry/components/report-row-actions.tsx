'use client';

import { ClipboardCheck, ClipboardList, Flag } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/features/global/components/button/button';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import { useReportRowActions } from '@/features/product-expiry/hooks';
import { useExpiryPermissions } from '@/features/product-expiry/hooks/use-expiry-permissions';
import type { ReportRowActionsProps } from '@/features/product-expiry/types';

/**
 * ReportRowActions - standalone inline actions for a report row with no
 * dropdown/kebab of its own (the store-wide reports list / the reports
 * table). For the existing per-batch kebab, see batch-row-actions.tsx, which
 * uses useReportRowActions directly instead — its trigger items live inside
 * DropDrawerContent, but the dialogs must not (see the hook's `dialogs` doc).
 *
 * Icon-only with the label as tooltip (not icon+text buttons) — the reports
 * table's actions column is a fixed width, and this row can show up to two
 * buttons at once (edit + view) for a PENDING adjustment; text labels
 * overflowed that column.
 */
export function ReportRowActions({
  adjustment,
  batch,
  subdomain,
  isOwnerOrAdmin,
}: ReportRowActionsProps) {
  const t = useTranslations('store.productExpiry');
  const isMobile = useIsMobile();
  const { canReport } = useExpiryPermissions();
  const { isPending, isApproved, isRejected, openEdit, openReview, openViewApproved, dialogs } = useReportRowActions({
    adjustment,
    batch,
    subdomain,
  });

  return (
    <>
      <div className="flex items-center gap-1.5 max-md:w-full">
        {isPending && canReport && (
          <Button
            type="button"
            variant="outline"
            size={isMobile ? 'sm' : 'icon-sm'}
            aria-label={t('actions.editReport')}
            tooltip={isMobile ? undefined : t('actions.editReport')}
            onClick={openEdit}
            className="max-md:flex-1"
          >
            <Flag className="size-3.5" />
            {isMobile && t('actions.editReport')}
          </Button>
        )}
        {isPending && isOwnerOrAdmin && (
          <Button
            type="button"
            size={isMobile ? 'sm' : 'icon-sm'}
            aria-label={t('actions.viewReport')}
            tooltip={isMobile ? undefined : t('actions.viewReport')}
            onClick={openReview}
            className="max-md:flex-1"
          >
            <ClipboardCheck className="size-3.5" />
            {isMobile && t('actions.viewReport')}
          </Button>
        )}
        {(isApproved || isRejected) && (
          <Button
            type="button"
            variant="outline"
            size={isMobile ? 'sm' : 'icon-sm'}
            aria-label={t(isRejected ? 'actions.viewRejected' : 'actions.viewApproved')}
            tooltip={isMobile ? undefined : t(isRejected ? 'actions.viewRejected' : 'actions.viewApproved')}
            onClick={openViewApproved}
            className="max-md:flex-1"
          >
            <ClipboardList className="size-3.5" />
            {isMobile && t(isRejected ? 'actions.viewRejected' : 'actions.viewApproved')}
          </Button>
        )}
      </div>

      {dialogs}
    </>
  );
}
