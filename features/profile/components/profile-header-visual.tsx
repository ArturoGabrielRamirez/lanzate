/**
 * Profile Header Visual Component
 *
 * Visual adapter that maps a UserWithStores record to EntityBanner props.
 * Receives user data via props (no data fetching).
 * Used by ProfileHeaderBar which handles data fetching.
 */

"use client";

import { motion, useScroll, useSpring, useTransform } from 'framer-motion';
import { User as UserIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import { EntityBanner } from '@/features/global/components/entity-banner/entity-banner';
import { Text } from '@/features/global/components/typography/text/text';
import { Title } from '@/features/global/components/typography/title/title';
import { ProfileHeaderToolbar } from '@/features/profile/components/profile-header-toolbar';
import type { ProfileHeaderVisualProps } from '@/features/profile/types';

export function ProfileHeaderVisual({ user }: ProfileHeaderVisualProps) {
  const t = useTranslations('profile.header');
  const compactOnScrollThreshold = 48;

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

  const emailPrefix = user.email.split('@')[0];
  const initials = emailPrefix
    .split(/[._-]/)
    .map((part: string) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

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
          <Text size="xs">{t('accountBadge')}</Text>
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
    <div className='sticky top-0 z-10'>
      <EntityBanner
        size="base"
        avatarPosition="inside"
        avatarFallback={initials || <UserIcon className="h-10 w-10" />}
        avatarAlt={user.email}
        titleNode={titleNode}
        descriptionNode={descriptionNode}
        actions={<ProfileHeaderToolbar email={user.email} />}
        autoCompactOnScroll
        compactOnScrollThreshold={compactOnScrollThreshold}
        innerClassName="container mx-auto"
        className="rounded-none group"
        bannerClassName="rounded-none border-x-0 border-t-0"
      />
    </div>
  );
}
