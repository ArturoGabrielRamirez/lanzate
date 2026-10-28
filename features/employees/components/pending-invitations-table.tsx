'use client';

/**
 * PendingInvitationsTable Component
 *
 * Displays pending store invitations with the same industrial table shell
 * used by the active employees list.
 */

import { Mail } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { InvitationCardRow } from '@/features/employees/components/invitation-card-row';
import { InvitationListColumnHeader } from '@/features/employees/components/invitation-list-column-header';
import type { PendingInvitationsTableProps } from '@/features/employees/types';
import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { IndustrialTableShell } from '@/features/global/components/industrial-table';

export function PendingInvitationsTable({ invitations, subdomain }: PendingInvitationsTableProps) {
  const t = useTranslations('store.employees');

  if (invitations.length === 0) {
    return (
      <EmptyState icon={<Mail className="h-4 w-4" />} title={t('noPendingInvitations')} className="grow-0" />
    );
  }

  return (
    <IndustrialTableShell>
      <InvitationListColumnHeader />
      <div className="flex flex-col divide-y divide-border">
        {invitations.map((invitation) => (
          <InvitationCardRow key={invitation.id} invitation={invitation} subdomain={subdomain} />
        ))}
      </div>
    </IndustrialTableShell>
  );
}
