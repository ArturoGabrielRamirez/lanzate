'use client';

import { ClipboardCheck, ClipboardList, Flag, MoreHorizontal } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/features/global/components/button/button';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import { useReportRowActions } from '@/features/product-expiry/hooks';
import { useExpiryPermissions } from '@/features/product-expiry/hooks/use-expiry-permissions';
import type { ReportRowActionsProps } from '@/features/product-expiry/types';
import { DropDrawer, DropDrawerContent, DropDrawerItem, DropDrawerTrigger } from '@/features/shadcn/components/ui/dropdrawer';

/**
 * ReportRowActions - the actions of a report row in the store-wide reports list.
 *
 * On a computer: icon-only buttons with the label as tooltip (the actions column is a fixed width
 * and a pending report can show two at once). On a phone: one "⋯" button that opens a menu with the
 * labelled actions, like the rows of /products and /branches, so the row does not fill up with text.
 * The dialogs the hook returns are rendered outside the menu: DropDrawerContent unmounts its
 * children on close, which would destroy a dialog's open state mid-flight.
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

  const viewClosedLabel = t(isRejected ? 'actions.viewRejected' : 'actions.viewApproved');

  const actions = [
    isPending && canReport && {
      key: 'edit',
      label: t('actions.editReport'),
      icon: Flag,
      onSelect: openEdit,
      variant: 'outline' as const,
    },
    isPending && isOwnerOrAdmin && {
      key: 'review',
      label: t('actions.viewReport'),
      icon: ClipboardCheck,
      onSelect: openReview,
      variant: 'default' as const,
    },
    (isApproved || isRejected) && {
      key: 'view',
      label: viewClosedLabel,
      icon: ClipboardList,
      onSelect: openViewApproved,
      variant: 'outline' as const,
    },
  ].filter((action) => action !== false);

  if (actions.length === 0) return <>{dialogs}</>;

  return (
    <>
      {isMobile ? (
        <DropDrawer>
          <DropDrawerTrigger asChild>
            <Button type="button" variant="outline" size="icon-sm" aria-label={t('actions.moreActions')}>
              <MoreHorizontal />
            </Button>
          </DropDrawerTrigger>
          <DropDrawerContent title={t('actions.reportMenuTitle')} description={t('actions.reportMenuDescription')}>
            {actions.map(({ key, label, icon: Icon, onSelect }) => (
              <DropDrawerItem key={key} onClick={onSelect}>
                <Icon className="mr-2 size-4" />
                {label}
              </DropDrawerItem>
            ))}
          </DropDrawerContent>
        </DropDrawer>
      ) : (
        <div className="flex items-center gap-1.5">
          {actions.map(({ key, label, icon: Icon, onSelect, variant }) => (
            <Button
              key={key}
              type="button"
              variant={variant}
              size="icon-sm"
              aria-label={label}
              tooltip={label}
              onClick={onSelect}
            >
              <Icon className="size-3.5" />
            </Button>
          ))}
        </div>
      )}

      {dialogs}
    </>
  );
}
