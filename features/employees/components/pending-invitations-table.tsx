'use client';

/**
 * PendingInvitationsTable Component
 *
 * Displays pending store invitations as a list of card rows, matching the
 * visual language used by products/orders/branches (BaseSurface column
 * header + BaseCard rows) instead of the generic DataTable primitive.
 */

import { Mail } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { InvitationCardRow } from '@/features/employees/components/invitation-card-row';
import { InvitationListColumnHeader } from '@/features/employees/components/invitation-list-column-header';
import type { PendingInvitationsTableProps } from '@/features/employees/types';
import { Item } from '@/features/global/components/item/item';

export function PendingInvitationsTable({ invitations, subdomain }: PendingInvitationsTableProps) {
  const t = useTranslations('store.employees');

  if (invitations.length === 0) {
    return (
      <Item
        className="flex flex-col gap-2 border-dashed opacity-50 hover:opacity-100 transition-all"
        variant="default"
        layout="vertical"
        icon={<Mail className="h-4 w-4" />}
        label={t('noPendingInvitations')}
        iconVariant="primary"
        size="lg"
      />
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <InvitationListColumnHeader />
      {invitations.map((invitation) => (
        <InvitationCardRow key={invitation.id} invitation={invitation} subdomain={subdomain} />
      ))}
    </div>
  );
}
