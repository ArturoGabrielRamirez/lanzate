/**
 * UserAvatar Container Component (Server Component)
 *
 * Fetches user data and renders the UserAvatarMenu.
 * Used with Suspense for loading states.
 */

import { getCurrentUserAction } from '@/features/auth/actions/get-current-user.action';
import { UserAvatarMenu } from '@/features/layout/components/user-avatar-menu';
import { UserAvatarSkeleton } from '@/features/layout/components/user-avatar-skeleton';
import { LANZATE_AGENTS } from '@/features/layout/constants/lanzate-agents';
import type { UserAvatarData } from '@/features/layout/types';

export async function UserAvatarContainer() {
  const result = await getCurrentUserAction();

  // If error or no user, show skeleton as fallback
  if (result.hasError || !result.payload) {
    return <UserAvatarSkeleton />;
  }

  const { authUser, user: dbUser } = result.payload;

  // DB avatarUrl takes priority over OAuth profile picture
  const userData: UserAvatarData = {
    name: authUser.user_metadata?.full_name || null,
    email: authUser.email || '',
    image: dbUser?.avatarUrl ?? authUser.user_metadata?.avatar_url ?? null,
  };

  return (
    <UserAvatarMenu
      user={userData}
      isLanzateAgent={LANZATE_AGENTS.includes(userData.email)}
    />
  );
}
