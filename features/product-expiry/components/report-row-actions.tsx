'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/features/global/components/button/button';
import { useReportRowActions } from '@/features/product-expiry/hooks';
import type { ReportRowActionsProps } from '@/features/product-expiry/types';

/**
 * ReportRowActions - standalone inline actions for a report row with no
 * dropdown/kebab of its own (the store-wide reports list). For the existing
 * per-batch kebab, see batch-row-actions.tsx, which uses
 * useReportRowActions directly instead — its trigger items live inside
 * DropDrawerContent, but the dialogs must not (see the hook's `dialogs` doc).
 */
export function ReportRowActions({
  adjustment,
  batch,
  subdomain,
  isOwnerOrAdmin,
}: ReportRowActionsProps) {
  const t = useTranslations('store.productExpiry');
  const { isPending, isApproved, openEdit, openReview, openViewApproved, dialogs } = useReportRowActions({
    adjustment,
    batch,
    subdomain,
  });

  return (
    <>
      <div className="flex items-center gap-1.5">
        {isPending && (
          <Button type="button" variant="outline" size="sm" onClick={openEdit}>
            {t('actions.editReport')}
          </Button>
        )}
        {isPending && isOwnerOrAdmin && (
          <Button type="button" size="sm" onClick={openReview}>
            {t('actions.viewReport')}
          </Button>
        )}
        {isApproved && (
          <Button type="button" variant="outline" size="sm" onClick={openViewApproved}>
            {t('actions.viewApproved')}
          </Button>
        )}
      </div>

      {dialogs}
    </>
  );
}
