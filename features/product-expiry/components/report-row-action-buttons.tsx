'use client';

import { Eye, Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { RowActions } from '@/features/global/components/row-actions/row-actions';
import { useExpiryPermissions } from '@/features/product-expiry/hooks/use-expiry-permissions';
import type { ReportRowActionButtonsProps } from '@/features/product-expiry/types';

export function ReportRowActionButtons({
  isOwnerOrAdmin,
  isPending,
  isRejected,
  openEdit,
  openView,
}: ReportRowActionButtonsProps) {
  const t = useTranslations('store.productExpiry');
  const { canReport } = useExpiryPermissions();
  const viewLabel = isPending ? t('actions.viewReport') : t(isRejected ? 'actions.viewRejected' : 'actions.viewApproved');

  return (
    <RowActions
      menuTitle={t('actions.moreActions')}
      menuDescription={t('actions.reportMenuDescription')}
      actions={[
        {
          key: 'view',
          kind: 'view',
          label: viewLabel,
          icon: <Eye />,
          onSelect: openView,
          hidden: isPending && !isOwnerOrAdmin,
        },
        {
          key: 'edit',
          kind: 'edit',
          label: t('actions.editReport'),
          icon: <Pencil />,
          onSelect: openEdit,
          hidden: !canReport,
          disabled: !isPending,
          disabledReason: t('actions.editReportClosed'),
        },
      ]}
    />
  );
}
