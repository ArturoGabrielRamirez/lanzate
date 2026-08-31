/**
 * InvitationErrorPage Component
 *
 * Displayed when an invitation token is invalid, expired, accepted, or cancelled.
 * Provides a user-friendly message and a link back to /stores.
 */

import { AlertCircle } from 'lucide-react';

import type { InvitationErrorPageProps } from '@/features/employees/types';
import { Link } from '@/i18n/navigation';

export function InvitationErrorPage({ message }: InvitationErrorPageProps) {
  return (
    <div className="self-stretch w-full flex flex-col items-center justify-center gap-6 px-4 py-8 text-center">
      <div className="flex flex-col items-center gap-3">
        <div className="rounded-full bg-destructive/10 p-4">
          <AlertCircle className="size-8 text-destructive" />
        </div>
        <h1 className="text-xl font-semibold text-foreground">Invitación no disponible</h1>
        <p className="max-w-sm text-muted-foreground">{message}</p>
      </div>
      <Link
        href="/stores"
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Volver a mis tiendas
      </Link>
    </div>
  );
}
