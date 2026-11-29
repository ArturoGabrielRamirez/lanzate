'use client';

import { ReportRowActionButtons } from '@/features/product-expiry/components/report-row-action-buttons';
import { useReportRowActions } from '@/features/product-expiry/hooks';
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
  const actions = useReportRowActions({
    adjustment,
    batch,
    subdomain,
  });

  return (
    <>
      <ReportRowActionButtons
        adjustment={adjustment}
        batch={batch}
        subdomain={subdomain}
        isOwnerOrAdmin={isOwnerOrAdmin}
        isPending={actions.isPending}
        isRejected={actions.isRejected}
        openEdit={actions.openEdit}
        openView={actions.openView}
      />
      {actions.dialogs}
    </>
  );
}
