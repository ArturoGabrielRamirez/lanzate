'use client';

import { useOptimistic, useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/features/global/components/button/button';
import { followUserAction } from '@/features/user-profile/actions/follow-user.action';
import { unfollowUserAction } from '@/features/user-profile/actions/unfollow-user.action';
import type { FollowButtonProps, FollowState } from '@/features/user-profile/types';

export function FollowButton({
  followingId,
  currentStatus,
  followerCount,
}: FollowButtonProps) {
  const [, startTransition] = useTransition();

  const [optimisticState, setOptimisticState] = useOptimistic<FollowState, Partial<FollowState>>(
    { status: currentStatus, followerCount },
    (current, update) => ({ ...current, ...update }),
  );

  function handleFollow() {
    startTransition(async () => {
      setOptimisticState({ status: 'ACCEPTED', followerCount: optimisticState.followerCount + 1 });
      const result = await followUserAction(followingId);
      if (result.hasError) {
        setOptimisticState({ status: currentStatus, followerCount });
        toast.error(result.message ?? 'No se pudo seguir al usuario.');
      }
    });
  }

  function handleUnfollow() {
    startTransition(async () => {
      setOptimisticState({
        status: null,
        followerCount: Math.max(0, optimisticState.followerCount - 1),
      });
      const result = await unfollowUserAction(followingId);
      if (result.hasError) {
        setOptimisticState({ status: currentStatus, followerCount });
        toast.error(result.message ?? 'No se pudo dejar de seguir.');
      }
    });
  }

  if (optimisticState.status === 'PENDING') {
    return (
      <Button variant="outline" size="sm" disabled>
        Solicitud enviada
      </Button>
    );
  }

  if (optimisticState.status === 'ACCEPTED') {
    return (
      <Button variant="outline" size="sm" onClick={handleUnfollow}>
        Siguiendo
      </Button>
    );
  }

  // status === null → not following
  return (
    <Button variant="default" size="sm" onClick={handleFollow}>
      Seguir
    </Button>
  );
}
