'use client';

/**
 * PrivateProfileCard Client Component
 *
 * Displayed when profileIsPublic === false and the viewer is neither the
 * profile owner nor an accepted follower.
 *
 * Replaces the stats + tabs area with a lock card explaining the private
 * profile state and offering a CTA to:
 *   - Logged-in users: "Enviar solicitud" button (calls followUserAction)
 *   - Unauthenticated users: "Iniciar sesión" link to /login?redirect=/u/[username]
 *
 * The profile header (banner, avatar, username) renders normally above this card;
 * only the content area is replaced.
 *
 * Prop types are defined here since this is a thin internal component; the
 * PrivateProfileCardProps interface is co-located with the component to keep
 * it discoverable. The canonical location for shared types is
 * features/user-profile/types/.
 */

import { Lock } from 'lucide-react';
import Link from 'next/link';
import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/features/global/components/button/button';
import { followUserAction } from '@/features/user-profile/actions/follow-user.action';
import {
  Card,
  CardContent,
} from '@/features/shadcn/components/ui/card';

// ---------------------------------------------------------------------------
// PrivateProfileCardProps
// ---------------------------------------------------------------------------

export interface PrivateProfileCardProps {
  /** Database ID of the profile's user (used when sending a follow request). */
  profileUserId: string;
  /** Username of the profile (used to build the login redirect). */
  username: string;
  /** Whether the current viewer is authenticated. */
  isAuthenticated: boolean;
}

// ---------------------------------------------------------------------------
// PrivateProfileCard
// ---------------------------------------------------------------------------

export function PrivateProfileCard({
  profileUserId,
  username,
  isAuthenticated,
}: PrivateProfileCardProps) {
  const [isPending, startTransition] = useTransition();

  function handleFollowRequest() {
    startTransition(async () => {
      const result = await followUserAction(profileUserId);
      if (result.hasError) {
        toast.error(result.message ?? 'No se pudo enviar la solicitud. Inténtalo de nuevo.');
      } else {
        toast.success('Solicitud enviada. El usuario deberá aceptarla.');
      }
    });
  }

  return (
    <Card className="mx-auto max-w-sm mt-8">
      <CardContent className="flex flex-col items-center gap-4 py-10 px-6 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted">
          <Lock className="h-7 w-7 text-muted-foreground" aria-hidden />
        </div>

        <div className="flex flex-col gap-1.5">
          <h2 className="text-base font-semibold">Perfil privado</h2>
          <p className="text-sm text-muted-foreground">
            Este perfil es privado. Para ver el contenido, debes seguir a este usuario y esperar
            a que acepte tu solicitud.
          </p>
        </div>

        {isAuthenticated ? (
          <Button
            onClick={handleFollowRequest}
            disabled={isPending}
            isLoading={isPending}
            className="min-h-[44px] min-w-[44px]"
          >
            Enviar solicitud
          </Button>
        ) : (
          <Button asChild className="min-h-[44px] min-w-[44px]">
            <Link href={`/login?redirect=/u/${username}`}>
              Iniciar sesión
            </Link>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
