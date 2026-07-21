'use client';

import { Calendar, Heart, UserCheck, Users } from 'lucide-react';
import { useState } from 'react';

import { StatTile } from '@/features/global/components/stat-tile/stat-tile';
import { formatAbsoluteDate } from '@/features/global/utils/date-formatting';
import { FollowersDrawer } from '@/features/user-profile/components/followers-drawer';
import { FollowingDrawer } from '@/features/user-profile/components/following-drawer';
import type { ProfileStatsProps } from '@/features/user-profile/types';

export function ProfileStats({
  userId,
  username,
  followerCount,
  followingCount,
  likeCount,
  memberSince,
}: ProfileStatsProps) {
  const [followersOpen, setFollowersOpen] = useState(false);
  const [followingOpen, setFollowingOpen] = useState(false);

  const memberSinceStr = formatAbsoluteDate(memberSince, 'es');

  return (
    <div className="flex flex-col gap-2">
      {/* Seguidores — interactive button wrapping StatTile */}
      <button
        type="button"
        onClick={() => setFollowersOpen(true)}
        className="text-left w-full min-h-[44px] rounded-lg hover:opacity-80 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`Ver ${followerCount} seguidores`}
      >
        <StatTile
          icon={<Users className="h-5 w-5" />}
          label="Seguidores"
          value={followerCount}
          className="pointer-events-none"
        />
      </button>

      {/* Siguiendo — interactive button wrapping StatTile */}
      <button
        type="button"
        onClick={() => setFollowingOpen(true)}
        className="text-left w-full min-h-[44px] rounded-lg hover:opacity-80 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`Ver ${followingCount} siguiendo`}
      >
        <StatTile
          icon={<UserCheck className="h-5 w-5" />}
          label="Siguiendo"
          value={followingCount}
          className="pointer-events-none"
        />
      </button>

      {/* Me gusta — static */}
      <StatTile
        icon={<Heart className="h-5 w-5" />}
        label="Me gusta"
        value={likeCount}
      />

      {/* Miembro desde — static */}
      <StatTile
        icon={<Calendar className="h-5 w-5" />}
        label="Miembro desde"
        value={memberSinceStr}
      />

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
