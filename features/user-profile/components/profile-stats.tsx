'use client';

import { Heart, UserCheck, Users } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { formatShortDate } from '@/features/global/utils/date-formatting';
import { FollowersDialog } from '@/features/user-profile/components/followers-dialog';
import { FollowingDialog } from '@/features/user-profile/components/following-dialog';
import { ProfileMemberCard } from '@/features/user-profile/components/profile-member-card';
import { ProfileStatCard } from '@/features/user-profile/components/profile-stat-card';
import { useProfileLikesDialog } from '@/features/user-profile/context/likes-dialog-context';
import type { ProfileStatsProps } from '@/features/user-profile/types';

export function ProfileStats({
  userId,
  username,
  followerCount,
  followingCount,
  likeCount,
  memberSince,
  bio,
  canViewLikes,
  owner,
  activitySummary,
}: ProfileStatsProps) {
  const t = useTranslations('userProfile.stats');
  const locale = useLocale();
  const [followersOpen, setFollowersOpen] = useState(false);
  const [followingOpen, setFollowingOpen] = useState(false);
  const likesDialog = useProfileLikesDialog();

  const memberSinceStr = formatShortDate(memberSince, locale);

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <ProfileMemberCard
        label={t('memberSince')}
        since={memberSinceStr}
        bio={bio}
        owner={owner}
        activitySummary={activitySummary}
      />

      <ProfileStatCard
        icon={<Users className="h-5 w-5" />}
        label={t('followers')}
        value={followerCount}
        onClick={() => setFollowersOpen(true)}
        ariaLabel={t('viewFollowersAriaLabel', { count: followerCount })}
      />

      <ProfileStatCard
        icon={<UserCheck className="h-5 w-5" />}
        label={t('following')}
        value={followingCount}
        onClick={() => setFollowingOpen(true)}
        ariaLabel={t('viewFollowingAriaLabel', { count: followingCount })}
      />

      <ProfileStatCard
        icon={<Heart className="h-5 w-5" />}
        label={t('likes')}
        value={likeCount}
        onClick={canViewLikes && likesDialog ? () => likesDialog.openLikes('variants') : undefined}
        ariaLabel={t('viewLikesAriaLabel', { count: likeCount })}
      />

      {/* Drawers — rendered at root so they overlay correctly */}
      <FollowersDialog
        userId={userId}
        username={username}
        open={followersOpen}
        onOpenChange={setFollowersOpen}
      />
      <FollowingDialog
        userId={userId}
        username={username}
        open={followingOpen}
        onOpenChange={setFollowingOpen}
      />
    </div>
  );
}
