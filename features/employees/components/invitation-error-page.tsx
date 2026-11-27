/**
 * InvitationErrorPage Component
 *
 * Displayed when an invitation token is invalid, expired, accepted, or cancelled.
 * Provides a user-friendly message and a link back to /stores.
 */

import { AlertCircle } from 'lucide-react';

import type { InvitationErrorPageProps } from '@/features/employees/types';
import { Text } from '@/features/global/components/typography/text/text';
import { Title } from '@/features/global/components/typography/title/title';
import { StatusPageShell } from '@/features/landing/components/industrial/status-page-shell';
import { Link } from '@/i18n/navigation';

export function InvitationErrorPage({ message }: InvitationErrorPageProps) {
  return (
    <StatusPageShell tag="LANZATE — INVITE" eyebrow="01 / Invite">
      <div className="flex w-full flex-col items-center gap-6 border border-border bg-card px-4 py-8 text-center">
        <div className="flex flex-col items-center gap-3">
          <div className="rounded-full bg-destructive/10 p-4">
            <AlertCircle className="size-8 text-destructive" />
          </div>
          <Title as="h1" size="sm">Invitación no disponible</Title>
          <Text size="inherit" tone="muted" className="max-w-sm">{message}</Text>
        </div>
        <Link
          href="/stores"
          className="text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Volver a mis tiendas
        </Link>
      </div>
    </StatusPageShell>
  );
}
