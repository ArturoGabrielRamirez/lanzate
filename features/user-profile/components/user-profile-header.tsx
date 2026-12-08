'use client';

import { Camera, User as UserIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { getCurrentUserAction } from '@/features/auth/actions';
import { acceptFollowRequestAction } from '@/features/global/actions/accept-follow-request.action';
import { rejectFollowRequestAction } from '@/features/global/actions/reject-follow-request.action';
import { Button } from '@/features/global/components/button/button';
import { MediaSelectorDialog } from '@/features/global/components/media/media-selector-dialog';
import { NotificationBell } from '@/features/global/components/notification-bell/notification-bell';
import type { NotificationItem } from '@/features/global/components/notification-bell/notification-bell.types';
import { SectionHeaderBanner } from '@/features/global/components/section-header/section-header-banner';
import { SectionHeaderDescription } from '@/features/global/components/section-header/section-header-description';
import { SectionHeaderTitle } from '@/features/global/components/section-header/section-header-title';
import { Text } from '@/features/global/components/typography/text/text';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { updateAvatarAction } from '@/features/profile/actions/update-avatar.action';
import { updateBannerAction } from '@/features/profile/actions/update-banner.action';
import { EditProfileDialog } from '@/features/user-profile/components/edit-profile-dialog';
import { FollowButton } from '@/features/user-profile/components/follow-button';
import { SHOW_FOLLOW_REQUESTS_BELL } from '@/features/user-profile/constants';
import type { UserProfileHeaderProps } from '@/features/user-profile/types';
import { Link } from '@/i18n/navigation';

export function UserProfileHeader({
  user,
  viewerFollow,
  isOwner,
  isAuthenticated,
  pendingFollowRequests,
  ownerEmail,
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
  const tMessages = useTranslations();
  const [, startTransition] = useTransition();

  // Anonymized accounts keep their User row forever (never hard-deleted) —
  // without this check the header would render the gibberish `deleted_<cuid>`
  // username as a live, interactive profile (docs/account-store-branch-lifecycle.md §7, #38).
  if (user.isAnonymized) {
    return (
      <div className="container mx-auto px-4 py-10 text-center">
        <Text size="base" weight="semibold">
          {t('deletedAccountTitle')}
        </Text>
        <Text size="sm" weight="normal" tone="muted" className="mt-1">
          {t('deletedAccountBody')}
        </Text>
      </div>
    );
  }

  const displayName = user.displayName ?? user.username;
  const initials = displayName
    .split(/[\s._-]+/)
    .filter(Boolean)
    .map((part: string) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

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
        toast.error(translateMessageKey(result.message, tMessages as unknown as (key: string) => string, t('updateAvatarError')));
        setDisplayAvatarUrl(user.avatarUrl ?? null);
      }
    });
  }

  function handleBannerSelected(url: string) {
    setDisplayBannerUrl(url);
    startTransition(async () => {
      const result = await updateBannerAction(url);
      if (result.hasError) {
        toast.error(translateMessageKey(result.message, tMessages as unknown as (key: string) => string, t('updateBannerError')));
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
    <div className="container mx-auto mt-auto flex items-center justify-end gap-2 opacity-50 transition-opacity group-hover:opacity-100">
      {SHOW_FOLLOW_REQUESTS_BELL && (
        <NotificationBell items={notificationItems} count={pendingFollowRequests.length} />
      )}
      <Button
        variant="default"
        size="icon"
        onClick={() => setBannerDialogOpen(true)}
        aria-label={t('editCover')}
        tooltip={t('editCover')}
      >
        <Camera className="h-4 w-4" />
      </Button>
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

  return (
    <>
      <SectionHeaderBanner
        bottomRule
        avatarSrc={displayAvatarUrl ?? undefined}
        avatarFallback={initials || <UserIcon className="h-10 w-10" />}
        avatarAlt={displayName}
        coverSrc={displayBannerUrl ?? undefined}
        titleNode={<SectionHeaderTitle title={displayName} />}
        descriptionNode={<SectionHeaderDescription>@{user.username}</SectionHeaderDescription>}
        actions={actionsNode}
        onEditAvatar={isOwner ? handleEditAvatar : undefined}
      />

      {/* Location (when the person shows it) under the banner; the bio lives in the "Member since" card */}
      {user.showLocation && user.location && (
        <div className="container mx-auto flex flex-col gap-1 border-x border-border bg-card px-4 pt-3">
          <Text size="xs">{user.location}</Text>
        </div>
      )}

      {/* MediaSelectorDialog for avatar (owner only) */}
      {isOwner && (
        <MediaSelectorDialog
          open={avatarDialogOpen}
          onOpenChange={setAvatarDialogOpen}
          mode="avatar"
          userId={user.id}
          userEmail={ownerEmail ?? ''}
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
          userEmail={ownerEmail ?? ''}
          currentUrl={displayBannerUrl}
          onSelect={handleBannerSelected}
        />
      )}
    </>
  );
}
