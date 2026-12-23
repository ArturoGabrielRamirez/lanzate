'use client';


import { RefreshCw, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { cancelInvitationAction } from '@/features/employees/actions/cancel-invitation.action';
import { resendInvitationAction } from '@/features/employees/actions/resend-invitation.action';
import type { InvitationRowActionsProps } from '@/features/employees/types';
import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog';
import { RowActions } from '@/features/global/components/row-actions/row-actions';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';

export function InvitationRowActions({ invitation, subdomain }: InvitationRowActionsProps) {
  const t = useTranslations();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isPendingCancel, startCancelTransition] = useTransition();
  const [isPendingResend, startResendTransition] = useTransition();

  function handleConfirmCancel() {
    startCancelTransition(async () => {
      const result = await cancelInvitationAction(invitation.id, subdomain);
      if (result.hasError) {
        toast.error(translateMessageKey(result.message, t, t('global.errors.unexpected'), result.messageValues));
      } else {
        toast.success(t('success.employees.invitationCancelled'));
      }
      setConfirmOpen(false);
    });
  }

  function handleResend() {
    startResendTransition(async () => {
      const result = await resendInvitationAction(invitation.id, subdomain);
      if (result.hasError) {
        toast.error(translateMessageKey(result.message, t, t('global.errors.unexpected'), result.messageValues));
      } else {
        toast.success(t('success.employees.invitationResent'));
      }
    });
  }

  const tInv = useTranslations('store.employees.invitationActions');

  return (
    <>
      <RowActions
        menuTitle={t('store.employees.moreOptionsAria')}
        menuDescription={invitation.email}
        actions={[
          {
            key: 'resend',
            label: tInv('resendAria'),
            icon: <RefreshCw />,
            disabled: isPendingResend || isPendingCancel,
            onSelect: handleResend,
          },
          {
            key: 'cancel',
            label: tInv('cancelAria'),
            icon: <X />,
            destructive: true,
            disabled: isPendingCancel || isPendingResend,
            onSelect: () => setConfirmOpen(true),
          },
        ]}
      />
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={tInv('cancelDialogTitle')}
        description={tInv('cancelDialogDescription', { email: invitation.email })}
        confirmLabel={tInv('cancelDialogConfirm')}
        cancelLabel={tInv('cancelDialogKeep')}
        variant="destructive"
        isPending={isPendingCancel}
        onConfirm={handleConfirmCancel}
      />
    </>
  );
}
