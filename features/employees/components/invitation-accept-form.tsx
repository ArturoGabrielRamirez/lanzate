'use client';

/**
 * InvitationAcceptForm Component
 *
 * Client component that lets authenticated users accept or decline a store invitation.
 * Shows store name, inviter, and offered role. Calls server actions and redirects.
 */

import { useTransition } from 'react';

import { Check, Store, User, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

import { acceptInvitationAction } from '@/features/employees/actions/accept-invitation.action';
import { declineInvitationAction } from '@/features/employees/actions/decline-invitation.action';
import type { InvitationAcceptFormProps } from '@/features/employees/types/employee.types';
import { Badge } from '@/features/global/components/badge/badge';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { Button } from '@/features/global/components/button/button';

const ROLE_LABELS: Record<string, string> = {
  MANAGER: 'Encargado',
  EMPLOYEE: 'Empleado',
};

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
      toast.success('¡Bienvenido al equipo!');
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
      toast.success('Invitación rechazada.');
      router.push('/stores');
    });
  }

  const inviterName =
    invitation.invitedBy.displayName ??
    invitation.invitedBy.username ??
    invitation.invitedBy.email;

  return (
    <div className="self-stretch w-full flex flex-col items-center justify-center gap-8 px-4 py-8">
      <div className="w-full max-w-md rounded-xl border bg-card p-8 shadow-sm">
        <div className="mb-6 flex flex-col items-center gap-4 text-center">
          <div className="rounded-full bg-primary/10 p-4">
            <Store className="size-8 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">{invitation.store.name}</h1>
            <p className="mt-1 text-muted-foreground">Invitación de colaboración</p>
          </div>
        </div>

        <div className="mb-6 space-y-3 rounded-lg bg-muted/50 p-4">
          <div className="flex items-center gap-2 text-sm">
            <User className="size-4 text-muted-foreground" />
            <span className="text-muted-foreground">Invitado por:</span>
            <span className="font-medium text-foreground">{inviterName}</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">Rol ofrecido:</span>
            <Badge variant="outline" size="sm">
              {ROLE_LABELS[invitation.role] ?? invitation.role}
            </Badge>
          </div>
        </div>

        <p className="mb-6 text-center text-sm text-muted-foreground">
          Al aceptar, tendrás acceso al panel de administración de{' '}
          <strong className="text-foreground">{invitation.store.name}</strong> con los permisos
          asignados.
        </p>

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            className="flex-1"
            onClick={handleAccept}
            disabled={isPendingAccept || isPendingDecline}
            startIcon={<Check className="size-4" />}
          >
            {isPendingAccept ? 'Aceptando…' : 'Aceptar invitación'}
          </Button>
          <Button
            className="flex-1"
            variant="outline"
            onClick={handleDecline}
            disabled={isPendingAccept || isPendingDecline}
            startIcon={<X className="size-4" />}
          >
            {isPendingDecline ? 'Rechazando…' : 'Rechazar'}
          </Button>
        </div>
      </div>
    </div>
  );
}
