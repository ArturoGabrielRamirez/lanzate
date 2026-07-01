/**
 * Deletion Status Page
 *
 * Public route — no authentication required.
 * Accessible to users who may no longer be able to log in (account anonymized).
 *
 * Facebook's data-deletion callback returns a URL pointing here with a
 * `?id=<confirmation_code>` query parameter. This page queries the
 * UserDeletionLog table to determine whether the deletion is still pending
 * or has been executed, then renders the appropriate status.
 *
 * URL: /[locale]/deletion-status?id=<confirmation_code>
 */

import { CheckCircle, Clock, HelpCircle } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { getDeletionStateByCodeData } from '@/features/profile/data/get-deletion-state-by-code.data';
import type { DeletionStatusPageProps } from '@/features/profile/types/deletion.types';
import { Container } from '@/features/global/components/container';
import { Title } from '@/features/global/components/typography/title/title';
import { Typography } from '@/features/global/components/typography/typography/typography';

// ── Metadata ──────────────────────────────────────────────────────────────────

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('profile.deletionStatus.meta');
  return {
    title: t('title'),
    description: t('description'),
    robots: { index: false, follow: false },
  };
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default async function DeletionStatusPage({ searchParams }: DeletionStatusPageProps) {
  const { id } = await searchParams;

  const state = id ? await getDeletionStateByCodeData(id) : 'not-found';

  return (
    <div className="w-full self-stretch flex items-center justify-center">
      <Container as="section" innerClassName="py-12 flex flex-col items-center text-center max-w-lg">
        {state === 'completed' && <CompletedState />}
        {state === 'pending' && <PendingState />}
        {state === 'not-found' && <NotFoundState />}
      </Container>
    </div>
  );
}

// ── State components ──────────────────────────────────────────────────────────

function CompletedState() {
  return (
    <div className="flex flex-col items-center gap-6">
      <CheckCircle className="h-16 w-16 text-green-500" aria-hidden="true" />
      <Title size="md">Datos eliminados</Title>
      <Typography variant="p" className="text-muted-foreground">
        Tu solicitud de eliminación de datos ha sido procesada correctamente. Toda tu
        información personal ha sido anonimizada según los requisitos del RGPD (Art. 17).
      </Typography>
      <Typography variant="p" className="text-muted-foreground">
        Si tienes alguna pregunta, puedes contactarnos a través de los canales de soporte
        disponibles en nuestro sitio web.
      </Typography>
    </div>
  );
}

function PendingState() {
  return (
    <div className="flex flex-col items-center gap-6">
      <Clock className="h-16 w-16 text-yellow-500" aria-hidden="true" />
      <Title size="md">Eliminación pendiente</Title>
      <Typography variant="p" className="text-muted-foreground">
        Hemos recibido tu solicitud de eliminación de datos. Tu información está
        programada para ser anonimizada dentro del período de gracia establecido.
      </Typography>
      <Typography variant="p" className="text-muted-foreground">
        Una vez procesada, esta página mostrará el estado como "completado". No es
        necesario que realices ninguna acción adicional.
      </Typography>
    </div>
  );
}

function NotFoundState() {
  return (
    <div className="flex flex-col items-center gap-6">
      <HelpCircle className="h-16 w-16 text-muted-foreground" aria-hidden="true" />
      <Title size="md">Solicitud no encontrada</Title>
      <Typography variant="p" className="text-muted-foreground">
        No encontramos una solicitud de eliminación asociada a este código de confirmación.
      </Typography>
      <Typography variant="p" className="text-muted-foreground">
        Si crees que esto es un error, por favor contacta a nuestro equipo de soporte
        indicando el código de confirmación que recibiste.
      </Typography>
    </div>
  );
}
