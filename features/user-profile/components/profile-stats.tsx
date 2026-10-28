'use client';

import { Calendar, Heart, UserCheck, Users } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { formatAbsoluteDate } from '@/features/global/utils/date-formatting';
import { FollowersDrawer } from '@/features/user-profile/components/followers-drawer';
import { FollowingDrawer } from '@/features/user-profile/components/following-drawer';
import { ProfileStatCard } from '@/features/user-profile/components/profile-stat-card';
import type { ProfileStatsProps } from '@/features/user-profile/types';

export function ProfileStats({
  userId,
  username,
  followerCount,
  followingCount,
  likeCount,
  memberSince,
}: ProfileStatsProps) {
  const t = useTranslations('userProfile.stats');
  const locale = useLocale();
  const [followersOpen, setFollowersOpen] = useState(false);
  const [followingOpen, setFollowingOpen] = useState(false);

  const memberSinceStr = formatAbsoluteDate(memberSince, locale);

  return (
    <div className="flex flex-col gap-2">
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

      <ProfileStatCard icon={<Heart className="h-5 w-5" />} label={t('likes')} value={likeCount} />

      <ProfileStatCard icon={<Calendar className="h-5 w-5" />} label={t('memberSince')} value={memberSinceStr} />

      {/* Drawers — rendered at root so they overlay correctly */}
      <FollowersDrawer
        userId={userId}
        username={username}
        open={followersOpen}
        onOpenChange={setFollowersOpen}
      />
      <FollowingDrawer
        userId={userId}
        username={username}
        open={followingOpen}
        onOpenChange={setFollowingOpen}
      />
    </div>
  );
}
