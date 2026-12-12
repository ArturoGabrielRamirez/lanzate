/**
 * Profile Header Visual Component
 *
 * Visual adapter that maps a UserWithStores record to the shared SectionHeaderBanner.
 * Receives user data via props (no data fetching).
 * Used by ProfileHeaderBar which handles data fetching.
 *
 * Avatar / Banner editing:
 *  - Clicking the avatar triggers a MediaSelectorDialog in 'avatar' mode.
 *  - Clicking the banner triggers a MediaSelectorDialog in 'banner' mode.
 *  - On selection: updateAvatarAction / updateBannerAction persists the URL
 *    and revalidates /profile so the change is reflected immediately.
 */

"use client";

import { User as UserIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { getCurrentUserAction } from '@/features/auth/actions';
import { Badge } from '@/features/global/components/badge/badge';
import { MediaSelectorDialog } from '@/features/global/components/media/media-selector-dialog';
import { SectionHeaderBanner } from '@/features/global/components/section-header/section-header-banner';
import { SectionHeaderDescription } from '@/features/global/components/section-header/section-header-description';
import { SectionHeaderTitle } from '@/features/global/components/section-header/section-header-title';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { updateAvatarAction } from '@/features/profile/actions/update-avatar.action';
import { updateBannerAction } from '@/features/profile/actions/update-banner.action';
import { ProfileHeaderToolbar } from '@/features/profile/components/profile-header-toolbar';
import type { ProfileHeaderVisualProps } from '@/features/profile/types';

export function ProfileHeaderVisual({ user }: ProfileHeaderVisualProps) {
  const t = useTranslations('profile.header');
  const tMessages = useTranslations();

  // ── MediaSelectorDialog state ─────────────────────────────────────────────
  const [avatarDialogOpen, setAvatarDialogOpen] = useState(false);
  const [bannerDialogOpen, setBannerDialogOpen] = useState(false);
  const [displayAvatarUrl, setDisplayAvatarUrl] = useState<string | null>(user.avatarUrl ?? null);
  const [displayBannerUrl, setDisplayBannerUrl] = useState<string | null>(user.bannerUrl ?? null);
  /**
   * OAuth profile pictures from each connected social provider (Google, Facebook).
   * Fetched lazily the first time the avatar dialog is opened, then cached.
   */
  const [oauthAvatars, setOauthAvatars] = useState<
    Array<{ provider: 'google' | 'facebook'; url: string; displayUrl?: string }>
  >([]);
  const [oauthFetched, setOauthFetched] = useState(false);
  const [, startTransition] = useTransition();

  // ── Derived values ────────────────────────────────────────────────────────
  const emailPrefix = user.email.split('@')[0];
  const initials = (() => {
    const src = user.displayName ?? user.username ?? emailPrefix;
    return src.replace(/[._-]/g, ' ').split(/\s+/).filter(Boolean).map((w: string) => w[0]).join('').toUpperCase().slice(0, 2);
  })();

  // ── Handlers ──────────────────────────────────────────────────────────────

  /** Opens the avatar selector; lazily maps connected provider avatars once. */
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
              // displayUrl routes through the server-side proxy to bypass Referer-based CDN blocks
              // (Google/Facebook block direct <img> loads from unknown origins).
              // The original absolute URL is kept in `url` so it is saved correctly to the DB.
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

  /** Persists the selected avatar URL to the User record. Updates display immediately. */
  function handleAvatarSelected(url: string) {
    setDisplayAvatarUrl(url);
    startTransition(async () => {
      const result = await updateAvatarAction(url);
      if (result.hasError) {
        toast.error(translateMessageKey(result.message, tMessages as unknown as (key: string) => string, tMessages('userProfile.header.updateAvatarError')));
        setDisplayAvatarUrl(user.avatarUrl ?? null);
      }
    });
  }

  /** Persists the selected banner URL to the User record. Updates display immediately. */
  function handleBannerSelected(url: string) {
    setDisplayBannerUrl(url);
    startTransition(async () => {
      const result = await updateBannerAction(url);
      if (result.hasError) {
        toast.error(translateMessageKey(result.message, tMessages as unknown as (key: string) => string, tMessages('userProfile.header.updateBannerError')));
        setDisplayBannerUrl(user.bannerUrl ?? null);
      }
    });
  }

  return (
    <>
      <SectionHeaderBanner
        avatarSrc={displayAvatarUrl ?? undefined}
        avatarFallback={initials || <UserIcon className="h-10 w-10" />}
        avatarAlt={user.email}
        coverSrc={displayBannerUrl ?? undefined}
        titleNode={
          <SectionHeaderTitle
            title={emailPrefix}
            fadingBadges={
              <Badge variant="outline" size="sm" tooltip={t('accountTooltip')}>
                {t('accountBadge')}
              </Badge>
            }
          />
        }
        descriptionNode={<SectionHeaderDescription>{user.email}</SectionHeaderDescription>}
        actions={<ProfileHeaderToolbar onEditCover={() => setBannerDialogOpen(true)} />}
        onEditAvatar={handleEditAvatar}
      />

      {/* Avatar selector dialog */}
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

      {/* Banner selector dialog */}
      <MediaSelectorDialog
        open={bannerDialogOpen}
        onOpenChange={setBannerDialogOpen}
        mode="banner"
        userId={user.id}
        userEmail={user.email}
        currentUrl={displayBannerUrl}
        onSelect={handleBannerSelected}
      />
    </>
  );
}
