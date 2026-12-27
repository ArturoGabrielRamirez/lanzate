'use client';

/**
 * InvitationAcceptForm Component
 *
 * Client component that lets authenticated users accept or decline a store invitation.
 * Shows store name, inviter, and offered role. Calls server actions and redirects.
 */


import { Check, Store, User, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';

import { acceptInvitationAction } from '@/features/employees/actions/accept-invitation.action';
import { declineInvitationAction } from '@/features/employees/actions/decline-invitation.action';
import { ROLE_LABELS } from '@/features/employees/constants';
import type { InvitationAcceptFormProps } from '@/features/employees/types';
import { Badge } from '@/features/global/components/badge/badge';
import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';
import { Title } from '@/features/global/components/typography/title/title';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { StatusPageShell } from '@/features/landing/components/industrial/status-page-shell';

export function InvitationAcceptForm({ invitation, token }: InvitationAcceptFormProps) {
  const t = useTranslations();
  const router = useRouter();
  const [isPendingAccept, startAcceptTransition] = useTransition();
  const [isPendingDecline, startDeclineTransition] = useTransition();

  function handleAccept() {
    startAcceptTransition(async () => {
      const result = await acceptInvitationAction(token);
      if (result.hasError) {
        toast.error(translateMessageKey(result.message, t, t('global.errors.unexpected'), result.messageValues));
        return;
      }
      toast.success(t('success.employees.welcomed'));
      router.push(`/stores/${invitation.store.subdomain}`);
    });
  }

  function handleDecline() {
    startDeclineTransition(async () => {
      const result = await declineInvitationAction(token);
      if (result.hasError) {
        toast.error(translateMessageKey(result.message, t, t('global.errors.unexpected'), result.messageValues));
        return;
      }
      toast.success(t('success.employees.invitationDeclined'));
      router.push('/stores');
    });
  }

  const inviterName =
    invitation.invitedBy.displayName ??
    invitation.invitedBy.username ??
    invitation.invitedBy.email;

  const tAccept = useTranslations('store.employees.acceptForm');

  const pageTitle = tAccept('collaborationInvitation');

  return (
    <StatusPageShell tag={`LANZATE — ${pageTitle.toUpperCase()}`} eyebrow={`01 / ${pageTitle}`}>
      <div className="w-full border border-border bg-card p-8">
        <div className="mb-6 flex flex-col items-center gap-4 text-center">
          <div className="rounded-full bg-primary/10 p-4">
            <Store className="size-8 text-primary" />
          </div>
          <div>
            <Title as="h1" size="md">{invitation.store.name}</Title>
            <Text size="inherit" tone="muted" className="mt-1">{pageTitle}</Text>
          </div>
        </div>

        <div className="mb-6 space-y-3 border border-border bg-muted/50 p-4">
          <div className="flex items-center gap-2 text-sm">
            <User className="size-4 text-muted-foreground" />
            <span className="text-muted-foreground">{tAccept('invitedBy')}</span>
            <span className="font-medium text-foreground">{inviterName}</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">{tAccept('offeredRole')}</span>
            <Badge variant="outline" size="sm">
              {ROLE_LABELS[invitation.role] ?? invitation.role}
            </Badge>
          </div>
        </div>

        <Text size="xs" align="center" className="mb-6">
          {tAccept('acceptDescription', { storeName: invitation.store.name })}
        </Text>

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            className="flex-1 rounded-sm"
            onClick={handleAccept}
            disabled={isPendingAccept || isPendingDecline}
            startIcon={<Check className="size-4" />}
          >
            {isPendingAccept ? tAccept('acceptingPending') : tAccept('accept')}
          </Button>
          <Button
            className="flex-1 rounded-sm"
            variant="outline"
            onClick={handleDecline}
            disabled={isPendingAccept || isPendingDecline}
            startIcon={<X className="size-4" />}
          >
            {isPendingDecline ? tAccept('decliningPending') : tAccept('decline')}
          </Button>
        </div>
      </div>
    </StatusPageShell>
  );
}
