/**
 * Profile Header Visual Component
 *
 * Visual adapter that maps a UserWithStores record to EntityBanner props.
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

import { motion, useScroll, useSpring, useTransform } from 'framer-motion';
import { User as UserIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { getCurrentUserAction } from '@/features/auth/actions';
import { Badge } from '@/features/global/components/badge/badge';
import { EntityBanner } from '@/features/global/components/entity-banner/entity-banner';
import { MediaSelectorDialog } from '@/features/global/components/media/media-selector-dialog';
import { Text } from '@/features/global/components/typography/text/text';
import { Title } from '@/features/global/components/typography/title/title';
import { updateAvatarAction } from '@/features/profile/actions/update-avatar.action';
import { updateBannerAction } from '@/features/profile/actions/update-banner.action';
import { ProfileHeaderToolbar } from '@/features/profile/components/profile-header-toolbar';
import type { ProfileHeaderVisualProps } from '@/features/profile/types';

export function ProfileHeaderVisual({ user }: ProfileHeaderVisualProps) {
  const t = useTranslations('profile.header');
  const compactOnScrollThreshold = 48;

  // ── Scroll animation (unchanged) ─────────────────────────────────────────
  const { scrollY } = useScroll();
  const rawProgress = useTransform(scrollY, [0, compactOnScrollThreshold], [0, 1], { clamp: true });
  const progress = useSpring(rawProgress, { stiffness: 600, damping: 15, mass: 0.5 });

  const titleScale = useTransform(progress, [0, 1], [1, 0.80]);
  const titleY = useTransform(progress, [0, 1], [0, -4]);

  const badgeOpacity = useTransform(progress, [0, 0.55, 1], [1, 1, 0]);
  const badgeScale = useTransform(progress, [0, 1], [1, 0.85]);
  const badgeMaxWidth = useTransform(progress, [0, 1], [160, 0]);

  const descriptionOpacity = useTransform(progress, [0, 0.6, 1], [1, 1, 0]);
  const descriptionMaxHeight = useTransform(progress, [0, 1], [24, 0]);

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
  const [isPending, startTransition] = useTransition();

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
        toast.error(result.message);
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
        toast.error(result.message);
        setDisplayBannerUrl(user.bannerUrl ?? null);
      }
    });
  }

  // ── Title / description nodes (unchanged) ─────────────────────────────────
  const titleNode = (
    <div className="flex items-center gap-2">
      <motion.div className="origin-left truncate" style={{ scale: titleScale, y: titleY }}>
        <Title size="lg" className="border-none leading-tight pb-0 truncate">
          {emailPrefix}
        </Title>
      </motion.div>
      <motion.div
        className="overflow-hidden shrink-0"
        style={{ opacity: badgeOpacity, scale: badgeScale, maxWidth: badgeMaxWidth }}
      >
        <Badge variant="outline" size="sm" tooltip={t('accountTooltip')}>
          {t('accountBadge')}
        </Badge>
      </motion.div>
    </div>
  );

  const descriptionNode = (
    <motion.div style={{ opacity: descriptionOpacity, maxHeight: descriptionMaxHeight, overflow: 'hidden' }}>
      <Text size="xs" className="truncate leading-snug text-muted-foreground/90">
        {user.email}
      </Text>
    </motion.div>
  );

  return (
    <>
      <div className='sticky top-0 z-10'>
        <EntityBanner
          size="base"
          avatarPosition="inside"
          avatarSrc={displayAvatarUrl ?? undefined}
          avatarFallback={initials || <UserIcon className="h-10 w-10" />}
          avatarAlt={user.email}
          coverSrc={displayBannerUrl ?? undefined}
          titleNode={titleNode}
          descriptionNode={descriptionNode}
          actions={<ProfileHeaderToolbar />}
          onEditAvatar={handleEditAvatar}
          onEditCover={() => setBannerDialogOpen(true)}
          autoCompactOnScroll
          compactOnScrollThreshold={compactOnScrollThreshold}
          innerClassName="rounded-none mx-auto container border-x border-border sm:px-4"
          className="rounded-none group"
          // At lg the ProfileTopNav below draws this rule itself, so its active tab can sit on it
          bannerClassName="rounded-none lg:border-b-0"
          contentClassName="rounded-none"
          grainy={false}
        />
      </div>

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
