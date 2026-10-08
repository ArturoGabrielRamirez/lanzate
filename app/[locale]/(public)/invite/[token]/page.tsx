/**
 * Invite Acceptance Page
 *
 * Public route — no auth required to land here.
 * Validates the invitation token server-side on every load.
 * Redirects to login if not authenticated, preserving the token in the return URL.
 *
 * Route: /[locale]/(public)/invite/[token]
 */

import { StoreInvitationStatus } from '@prisma/client';
import { redirect } from 'next/navigation';

import { findUserByEmailData, getUserBySupabaseId } from '@/features/auth/data';
import { InvitationAcceptForm } from '@/features/employees/components/invitation-accept-form';
import { InvitationErrorPage } from '@/features/employees/components/invitation-error-page';
import { getStoreInvitationByTokenData } from '@/features/employees/data/get-store-invitation-by-token.data';
import type { InvitePageProps } from '@/features/employees/types';
import { getLegalContentService } from '@/features/legal/services/get-legal-content.service';
import { createClient } from '@/lib/supabase/server';

import type { Metadata } from 'next';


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

  // A live session with no matching `users` row is a known edge case (e.g.
  // a recovery session from PasswordResetHandler before the new password is
  // submitted, or any session predating the self-heal work in
  // ensure-db-user.service.ts) — getUserBySupabaseId throws uncaught on a
  // miss, which would otherwise crash this Server Component with a 500
  // instead of degrading gracefully, same pattern already guarded against
  // in /u/[username]/page.tsx and /s/[subdomain]/my-orders/page.tsx
  // (docs/account-store-branch-lifecycle.md §7, hallazgo "invite crash").
  let dbUser;
  try {
    dbUser = await getUserBySupabaseId(session.user.id);
  } catch {
    redirect(`/login?redirect=/invite/${token}`);
  }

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

  // Re-acceptance gate (same rule the (private) layout enforces): this page
  // lives in (public) precisely so an existing session can land here
  // without ever passing through that layout, so it needs its own check —
  // otherwise someone with a stale termsAcceptedVersion could accept an
  // invitation (acceptInvitationAction only calls requireAuth(), no terms
  // check) without ever re-consenting (docs/account-create.md hallazgo 23).
  const termsContent = await getLegalContentService('TERMS');
  if (
    termsContent?.version !== undefined &&
    termsContent.version > 0 &&
    dbUser.termsAcceptedVersion < termsContent.version
  ) {
    redirect(`/accept-terms?redirect=/invite/${token}`);
  }

  return <InvitationAcceptForm invitation={invitation} token={token} />;
}
