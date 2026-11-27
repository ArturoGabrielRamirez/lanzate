'use client';

import { User as UserIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { getCurrentUserAction } from '@/features/auth/actions';
import { acceptFollowRequestAction } from '@/features/global/actions/accept-follow-request.action';
import { rejectFollowRequestAction } from '@/features/global/actions/reject-follow-request.action';
import { Button } from '@/features/global/components/button/button';
import { EntityBanner } from '@/features/global/components/entity-banner/entity-banner';
import { MediaSelectorDialog } from '@/features/global/components/media/media-selector-dialog';
import { NotificationBell } from '@/features/global/components/notification-bell/notification-bell';
import type { NotificationItem } from '@/features/global/components/notification-bell/notification-bell.types';
import { Text } from '@/features/global/components/typography/text/text';
import { formatAbsoluteDate } from '@/features/global/utils/date-formatting';
import { updateAvatarAction } from '@/features/profile/actions/update-avatar.action';
import { updateBannerAction } from '@/features/profile/actions/update-banner.action';
import { EditProfileDialog } from '@/features/user-profile/components/edit-profile-dialog';
import { FollowButton } from '@/features/user-profile/components/follow-button';
import type { UserProfileHeaderProps } from '@/features/user-profile/types';
import { Link } from '@/i18n/navigation';

export function UserProfileHeader({
  user,
  viewerFollow,
  isOwner,
  isAuthenticated,
  locale,
  pendingFollowRequests,
}: UserProfileHeaderProps) {
  const [avatarDialogOpen, setAvatarDialogOpen] = useState(false);
  const [bannerDialogOpen, setBannerDialogOpen] = useState(false);
  const [displayAvatarUrl, setDisplayAvatarUrl] = useState<string | null>(user.avatarUrl ?? null);
  const [displayBannerUrl, setDisplayBannerUrl] = useState<string | null>(user.bannerUrl ?? null);
  const [oauthAvatars, setOauthAvatars] = useState<
    Array<{ provider: 'google' | 'facebook'; url: string; displayUrl?: string }>
  >([]);
  const [oauthFetched, setOauthFetched] = useState(false);
  const t = useTranslations('userProfile.header');
  const [, startTransition] = useTransition();

  // Anonymized accounts keep their User row forever (never hard-deleted) —
  // without this check the header would render the gibberish `deleted_<cuid>`
  // username as a live, interactive profile (docs/account-store-branch-lifecycle.md §7, #38).
  if (user.isAnonymized) {
    return (
      <div className="container mx-auto px-4 py-10 text-center">
        <Text size="base" className="font-semibold">
          {t('deletedAccountTitle')}
        </Text>
        <Text size="sm" weight="normal" className="text-muted-foreground mt-1">
          {t('deletedAccountBody')}
        </Text>
      </div>
    );
  }

  const displayName = user.displayName ?? user.username;
  const emailPrefix = user.email.split('@')[0];
  const initials = emailPrefix
    .split(/[._-]/)
    .map((part: string) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const memberSince = formatAbsoluteDate(user.createdAt, locale);

  function handleEditAvatar() {
    if (!oauthFetched) {
      setOauthFetched(true);
      getCurrentUserAction().then((result) => {
        if (!result.hasError && result.payload) {
          const identities = result.payload.authUser?.identities ?? [];
          const mapped = identities
            .filter(
              (identity) =>
                identity.provider === 'google' || identity.provider === 'facebook',
            )
            .map((identity) => {
              const url = (identity.identity_data?.['avatar_url'] as string | undefined) ?? '';
              const displayUrl = url ? `/api/oauth-photo?src=${encodeURIComponent(url)}` : undefined;
              return { provider: identity.provider as 'google' | 'facebook', url, displayUrl };
            })
            .filter((entry) => Boolean(entry.url));
          setOauthAvatars(mapped);
        }
      });
    }
    setAvatarDialogOpen(true);
  }

  function handleAvatarSelected(url: string) {
    setDisplayAvatarUrl(url);
    startTransition(async () => {
      const result = await updateAvatarAction(url);
      if (result.hasError) {
        toast.error(result.message ?? t('updateAvatarError'));
        setDisplayAvatarUrl(user.avatarUrl ?? null);
      }
    });
  }

  function handleBannerSelected(url: string) {
    setDisplayBannerUrl(url);
    startTransition(async () => {
      const result = await updateBannerAction(url);
      if (result.hasError) {
        toast.error(result.message ?? t('updateBannerError'));
        setDisplayBannerUrl(user.bannerUrl ?? null);
      }
    });
  }

  const notificationItems: NotificationItem[] = pendingFollowRequests.map((req) => ({
    id: req.id,
    type: 'follow_request',
    avatar: req.follower.avatarUrl,
    label: `@${req.follower.username}`,
    href: `/u/${req.follower.username}`,
    actions: [
      {
        label: t('acceptFollowRequest'),
        variant: 'default' as const,
        onClick: async () => {
          const result = await acceptFollowRequestAction(req.id);
          if (result.hasError) throw new Error(result.message);
        },
      },
      {
        label: t('rejectFollowRequest'),
        variant: 'outline' as const,
        onClick: async () => {
          const result = await rejectFollowRequestAction(req.id);
          if (result.hasError) throw new Error(result.message);
        },
      },
    ],
  }));

  // REJECTED status has no active follow relationship — treat as null.
  const followButtonStatus: 'ACCEPTED' | 'PENDING' | null =
    viewerFollow?.status === 'ACCEPTED' || viewerFollow?.status === 'PENDING'
      ? viewerFollow.status
      : null;

  const actionsNode = isOwner ? (
    <div className="flex items-center gap-2">
      <NotificationBell
        items={notificationItems}
        count={pendingFollowRequests.length}
      />
      <EditProfileDialog user={user} />
    </div>
  ) : isAuthenticated ? (
    <FollowButton
      followingId={user.id}
      followingUsername={user.username}
      currentStatus={followButtonStatus}
      followerCount={user._count.followedBy}
    />
  ) : (
    <Button variant="default" size="sm" asChild>
      <Link href={`/login?redirect=/u/${user.username}`}>
        {t('loginToFollow')}
      </Link>
    </Button>
  );

  const titleNode = (
    <div className="flex flex-col min-w-0">
      <span className="text-base font-semibold leading-tight truncate">{displayName}</span>
      <Text size="xs" className="text-muted-foreground/90 truncate leading-snug">
        @{user.username}
      </Text>
    </div>
  );

  const descriptionNode = user.profileBio ? (
    <Text size="xs" className="text-muted-foreground/80 leading-snug mt-0.5 line-clamp-2">
      {user.profileBio}
    </Text>
  ) : undefined;

  return (
    <>
      <EntityBanner
        size="base"
        avatarPosition="inside"
        avatarSrc={displayAvatarUrl ?? undefined}
        avatarFallback={initials || <UserIcon className="h-6 w-6" />}
        avatarAlt={displayName}
        coverSrc={displayBannerUrl ?? undefined}
        titleNode={titleNode}
        descriptionNode={descriptionNode}
        actions={actionsNode}
        onEditAvatar={isOwner ? handleEditAvatar : undefined}
        onEditCover={isOwner ? () => setBannerDialogOpen(true) : undefined}
        innerClassName="container mx-auto"
        className="rounded-none"
        bannerClassName="rounded-none border-x-0 border-t-0"
      />

      {/* Sub-header info row: location (when enabled) + member since (always) */}
      {(user.showLocation && user.location) ? (
        <div className="container mx-auto px-4 pt-3 pb-1 flex flex-wrap items-center gap-x-4 gap-y-1">
          <Text size="xs" className="text-muted-foreground">
            {user.location}
          </Text>
          <Text size="xs" className="text-muted-foreground">
            {t('memberSince', { date: memberSince })}
          </Text>
        </div>
      ) : (
        <div className="container mx-auto px-4 pt-3 pb-1">
          <Text size="xs" className="text-muted-foreground">
            {t('memberSince', { date: memberSince })}
          </Text>
        </div>
      )}

      {/* Bio shown below header on its own line */}
      {user.profileBio && (
        <div className="container mx-auto px-4 pb-2">
          <Text size="sm" weight="normal" className="text-foreground/80">
            {user.profileBio}
          </Text>
        </div>
      )}

      {/* MediaSelectorDialog for avatar (owner only) */}
      {isOwner && (
        <MediaSelectorDialog
          open={avatarDialogOpen}
          onOpenChange={setAvatarDialogOpen}
          mode="avatar"
          userId={user.id}
          userEmail={user.email}
          oauthAvatars={oauthAvatars}
          currentUrl={displayAvatarUrl}
          onSelect={handleAvatarSelected}
        />
      )}

      {/* MediaSelectorDialog for banner (owner only) */}
      {isOwner && (
        <MediaSelectorDialog
          open={bannerDialogOpen}
          onOpenChange={setBannerDialogOpen}
          mode="banner"
          userId={user.id}
          userEmail={user.email}
          currentUrl={displayBannerUrl}
          onSelect={handleBannerSelected}
        />
      )}
    </>
  );
}
