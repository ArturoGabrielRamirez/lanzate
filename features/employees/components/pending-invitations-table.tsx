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

export function PendingInvitationsTable({ invitations, subdomain }: PendingInvitationsTableProps) {
  const t = useTranslations('store.employees');

  if (invitations.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/5 py-16">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/50 ring-1 ring-border shadow-sm">
          <Mail className="h-8 w-8 text-muted-foreground" />
        </div>
        <p className="max-w-[400px] text-center text-sm text-muted-foreground leading-relaxed">
          {t('noPendingInvitations')}
        </p>
      </div>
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
