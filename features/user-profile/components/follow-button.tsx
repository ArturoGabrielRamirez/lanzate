'use client';

import { Clock, UserCheck, UserPlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useOptimistic, useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/features/global/components/button/button';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { followUserAction } from '@/features/user-profile/actions/follow-user.action';
import { unfollowUserAction } from '@/features/user-profile/actions/unfollow-user.action';
import type { FollowButtonProps, FollowState } from '@/features/user-profile/types';

export function FollowButton({
  followingId,
  currentStatus,
  followerCount,
}: FollowButtonProps) {
  const t = useTranslations('userProfile.followButton');
  const tMessages = useTranslations();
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
        toast.error(translateMessageKey(result.message, tMessages as unknown as (key: string) => string, t('followError')));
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
        toast.error(translateMessageKey(result.message, tMessages as unknown as (key: string) => string, t('unfollowError')));
      }
    });
  }

  if (optimisticState.status === 'PENDING') {
    return (
      <Button variant="outline" size="sm" disabled startIcon={<Clock className="h-3.5 w-3.5" />}>
        {t('requestSent')}
      </Button>
    );
  }

  if (optimisticState.status === 'ACCEPTED') {
    return (
      <Button variant="outline" size="sm" onClick={handleUnfollow} startIcon={<UserCheck className="h-3.5 w-3.5" />}>
        {t('following')}
      </Button>
    );
  }

  // status === null → not following
  return (
    <Button variant="default" size="sm" onClick={handleFollow} startIcon={<UserPlus className="h-3.5 w-3.5" />}>
      {t('follow')}
    </Button>
  );
}
