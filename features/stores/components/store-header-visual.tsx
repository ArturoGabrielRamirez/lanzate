/**
 * Store Header Visual Component
 *
 * Visual adapter that maps a Store record to EntityBanner props.
 * Receives store data via props (no data fetching).
 * Used by StoreHeaderBar which handles data fetching.
 */

"use client";

import { motion, useScroll, useSpring, useTransform } from 'framer-motion';
import { Store as StoreIcon } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import { EntityBanner } from '@/features/global/components/entity-banner/entity-banner';
import { Text } from '@/features/global/components/typography/text/text';
import { Title } from '@/features/global/components/typography/title/title';
import { StoreHeaderToolbar } from '@/features/stores/components/store-header-toolbar';
import type { StoreHeaderVisualProps } from '@/features/stores/types';

export function StoreHeaderVisual({ store, isOwner = true, subdomain }: StoreHeaderVisualProps) {
  const pathname = usePathname();
  const productIdMatch = pathname.match(/\/products\/([^/]+)(?:\/|$)/);
  const productId = productIdMatch?.[1];
  const variantIdMatch = pathname.match(/\/variants\/([^/]+)(?:\/|$)/);
  const variantId = variantIdMatch?.[1];
  const t = useTranslations('store.header');
  const compactOnScrollThreshold = 48;

  const { scrollY } = useScroll();
  const rawProgress = useTransform(scrollY, [0, compactOnScrollThreshold], [0, 1], { clamp: true });
  const progress = useSpring(rawProgress, { stiffness: 600, damping: 15, mass: 0.5 });

  const titleScale = useTransform(progress, [0, 1], [1, 0.80]);
  const titleY = useTransform(progress, [0, 1], [0, -4]);

  const ownerBadgeOpacity = useTransform(progress, [0, 0.55, 1], [1, 1, 0]);
  const ownerBadgeScale = useTransform(progress, [0, 1], [1, 0.85]);
  const ownerBadgeMaxWidth = useTransform(progress, [0, 1], [160, 0]);

  const descriptionOpacity = useTransform(progress, [0, 0.6, 1], [1, 1, 0]);
  const descriptionMaxHeight = useTransform(progress, [0, 1], [24, 0]);

  const initials = store.name
    .split(' ')
    .map((word) => word[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const titleNode = (
    <div className="flex flex-wrap items-center gap-2">
      <motion.div className="origin-left truncate" style={{ scale: titleScale, y: titleY }}>
        <Title size="lg" className="border-none leading-tight pb-0 truncate">
          {store.name}
        </Title>
      </motion.div>
      {isOwner ? (
        <motion.div
          className="overflow-hidden"
          style={{ opacity: ownerBadgeOpacity, scale: ownerBadgeScale, maxWidth: ownerBadgeMaxWidth }}
        >
          <Badge variant="outline" size="sm" tooltip={t('ownerTooltip')}>
            <Text size="xs">{t('ownerBadge')}</Text>
          </Badge>
        </motion.div>
      ) : null}
    </div>
  );

  const descriptionNode = (
    <motion.div style={{ opacity: descriptionOpacity, maxHeight: descriptionMaxHeight, overflow: 'hidden' }}>
      <Text size="xs" className="truncate leading-snug text-muted-foreground/90">
        {store.description ?? t('noDescription')}
      </Text>
    </motion.div>
  );

  return (
    <header className='sticky top-0 z-10'>
      <EntityBanner
        size="base"
        avatarPosition="inside"
        avatarSrc={store.logoUrl ?? undefined}
        avatarAlt={store.name}
        avatarFallback={initials || <StoreIcon className="h-10 w-10" />}
        coverSrc={store.coverImage ?? undefined}
        coverAlt={`${store.name} cover`}
        titleNode={titleNode}
        descriptionNode={descriptionNode}
        actions={<StoreHeaderToolbar store={store} isOwner={isOwner} productId={productId} variantId={variantId} subdomain={subdomain} />}
        autoCompactOnScroll
        compactOnScrollThreshold={compactOnScrollThreshold}
        innerClassName="container mx-auto"
        className="rounded-none group"
        bannerClassName="rounded-none border-x-0 border-t-0"
      />
    </header>
  );
}
