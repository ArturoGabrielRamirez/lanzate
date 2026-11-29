'use client';

import { ClipboardCheck, ClipboardList, Flag } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { RowActions } from '@/features/global/components/row-actions/row-actions';
import { useReportRowActions } from '@/features/product-expiry/hooks';
import { useExpiryPermissions } from '@/features/product-expiry/hooks/use-expiry-permissions';
import type { ReportRowActionsProps } from '@/features/product-expiry/types';

/**
 * ReportRowActions - the actions of a report row (the store-wide reports list and the "last 5"
 * dialog), through the shared RowActions: icon buttons with tooltip on a computer, one "more
 * actions" sheet on a phone.
 *
 * Every report shows the same set: "view" (the review dialog of a pending report, for who can
 * approve it; the read-only one of an approved, rejected or withdrawn report, for anyone) and
 * "Editar reporte" (only for who can report; drawn disabled with its reason once the report is
 * closed). Permissions hide an action, the state of the report disables it.
 * The dialogs the hook returns are rendered outside the menu: DropDrawerContent unmounts its
 * children on close, which would destroy a dialog's open state mid-flight.
 */
export function ReportRowActions({ adjustment, batch, subdomain, isOwnerOrAdmin }: ReportRowActionsProps) {
  const t = useTranslations('store.productExpiry');
  const { canReport } = useExpiryPermissions();
  const { isPending, isRejected, openEdit, openReview, openViewApproved, dialogs } = useReportRowActions({
    adjustment,
    batch,
    subdomain,
  });

  const viewLabel = isPending ? t('actions.viewReport') : t(isRejected ? 'actions.viewRejected' : 'actions.viewApproved');

  return (
    <>
      <RowActions
        menuTitle={t('actions.moreActions')}
        menuDescription={t('actions.reportMenuDescription')}
        actions={[
          {
            key: 'view',
            kind: 'view',
            label: viewLabel,
            icon: isPending ? <ClipboardCheck /> : <ClipboardList />,
            onSelect: isPending ? openReview : openViewApproved,
            // Reviewing a pending report is for who can approve it
            hidden: isPending && !isOwnerOrAdmin,
          },
          {
            key: 'edit',
            kind: 'edit',
            label: t('actions.editReport'),
            icon: <Flag />,
            onSelect: openEdit,
            hidden: !canReport,
            // Only a pending report can be edited
            disabled: !isPending,
            disabledReason: t('actions.editReportClosed'),
          },
        ]}
      />

      {dialogs}
    </>
  );
}
