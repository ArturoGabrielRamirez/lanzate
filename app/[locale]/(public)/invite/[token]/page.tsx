/**
 * Invite Acceptance Page
 *
 * Public route — no auth required to land here.
 * Validates the invitation token server-side on every load.
 * Redirects to login if not authenticated, preserving the token in the return URL.
 *
 * Route: /[locale]/(public)/invite/[token]
 */

import { redirect } from 'next/navigation';

import { findUserByEmailData, getUserBySupabaseId } from '@/features/auth/data';
import { getStoreInvitationByTokenData } from '@/features/employees/data/get-store-invitation-by-token.data';
import { InvitationAcceptForm } from '@/features/employees/components/invitation-accept-form';
import { InvitationErrorPage } from '@/features/employees/components/invitation-error-page';
import { createClient } from '@/lib/supabase/server';

import { StoreInvitationStatus } from '@prisma/client';
import type { Metadata } from 'next';

interface InvitePageProps {
  params: Promise<{ token: string; locale: string }>;
}

export async function generateMetadata({ params }: InvitePageProps): Promise<Metadata> {
  const { token } = await params;
  const invitation = await getStoreInvitationByTokenData(token);
  const storeName = invitation?.store?.name;

  return {
    title: storeName ? `Invitación de ${storeName}` : 'Invitación de colaboración',
    robots: { index: false, follow: false },
  };
}

export default async function InvitePage({ params }: InvitePageProps) {
  const { token } = await params;

  const invitation = await getStoreInvitationByTokenData(token);

  if (!invitation) {
    return <InvitationErrorPage message="La invitación no existe o el enlace es inválido." />;
  }

  if (invitation.status === StoreInvitationStatus.ACCEPTED) {
    return <InvitationErrorPage message="Esta invitación ya fue aceptada." />;
  }

  if (invitation.status === StoreInvitationStatus.CANCELLED) {
    return <InvitationErrorPage message="Esta invitación fue cancelada." />;
  }

  if (invitation.expiresAt < new Date()) {
    return <InvitationErrorPage message="Esta invitación ha expirado. Pedile al dueño que te envíe una nueva invitación." />;
  }

  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    const existingUser = await findUserByEmailData(invitation.email);
    if (existingUser) {
      redirect(`/login?redirect=/invite/${token}`);
    } else {
      redirect(`/signup?redirect=/invite/${token}&email=${encodeURIComponent(invitation.email)}`);
    }
  }

  const dbUser = await getUserBySupabaseId(session.user.id);

  const isOwner = dbUser?.id === invitation.store.ownerId;
  if (isOwner) {
    return (
      <InvitationErrorPage message="Estás logueado como el propietario de esta tienda. Esta invitación es para otra cuenta." />
    );
  }

  const isWrongAccount = dbUser?.email.toLowerCase() !== invitation.email.toLowerCase();
  if (isWrongAccount) {
    return (
      <InvitationErrorPage message={`Esta invitación fue enviada a ${invitation.email}. Cerrá sesión e iniciá con esa cuenta para poder aceptarla.`} />
    );
  }

  return <InvitationAcceptForm invitation={invitation} token={token} />;
}
