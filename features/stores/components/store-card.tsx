'use client';

/**
 * Store Card Component
 *
 * Individual store card with animation support.
 * Displays store name, description, and creation date.
 *
 * @example
 * ```tsx
 * <StoreCard store={store} index={0} animationDelay={0.1} />
 * ```
 */

import { motion } from 'framer-motion';
import { ExternalLink, Calendar, MoreVertical, Store } from 'lucide-react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';

import { Avatar } from '@/features/global/components/avatar/avatar';
import { InlineShortcut } from '@/features/global/components/keyboard-shortcuts';
import {
  BaseCard,
  BaseCardFooter,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Button } from '@/features/global/components/button/button';
import { Item } from '@/features/global/components/item/item';
import { Text } from '@/features/global/components/typography/text/text';
import { Title } from '@/features/global/components/typography/title/title';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerItem,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer';
import type { StoreCardProps } from '@/features/stores/types';
import { formatDate } from '@/features/stores/utils';
import { Link } from '@/i18n/navigation';

const DEFAULT_ANIMATION_DELAY = 0.1;

export function StoreCard({ store, index = 0, animationDelay = DEFAULT_ANIMATION_DELAY }: StoreCardProps) {

  const isMobile = useIsMobile();
  const t = useTranslations('store.storeCard');

  const storeMenuContent = (
    <DropDrawerContent>
      <DropDrawerItem asChild icon={<ExternalLink className="h-4 w-4" />}>
        <Link href={`/stores/${store.subdomain}`}>
          {t('goToStore')}
        </Link>
      </DropDrawerItem>
    </DropDrawerContent>
  );

  return (
    <motion.article
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3, delay: index * animationDelay }}
      className="flex"
    >
      {isMobile ? (
        <DropDrawer>
          <BaseSurface className="group h-full min-h-30 flex flex-col items-center justify-center gap-3 w-full relative" grainy interactive>
            <Item
              rounded="md"
              layout="vertical"
              variant="ghost"
              icon={<Store />}
              iconSize="lg"
              iconVariant="primary"
              size="sm"
              label={store.name}
              description={store.description ? (
                <Typography variant='muted'>{store.description}</Typography>
              ) : "No description available"}
            />
            <div className='flex gap-2 relative z-10'>
              <DropDrawerTrigger asChild>
                <Button startIcon={<MoreVertical className="h-4 w-4" />}>
                  {t('options')}
                </Button>
              </DropDrawerTrigger>
            </div>
            <Link href={`/stores/${store.subdomain}`} className="absolute inset-0 z-0" aria-label={store.name} />
          </BaseSurface>
          {storeMenuContent}
        </DropDrawer>
      ) : (
        <BaseSurface asChild grainy interactive>
          <BaseCard
            size="sm"
            hover="default"
            rounded="md"
            className="grow justify-between dark:shadow-2xl"
            padding="none"
          >
            <BaseCardHeader
              title={(
                <div className="flex flex-wrap items-center">
                  <Title size='sm'>{store.name}</Title>
                  {index < 5 && <InlineShortcut keys={[String(index + 1)]} className="relative z-10 hidden lg:inline-flex" />}
                </div>
              )}
              description={store.description}
              className='z-10'
              action={(
                <DropDrawer>
                  <DropDrawerTrigger asChild>
                    <Button size="icon" variant="default" className='hidden md:flex relative z-10'>
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropDrawerTrigger>
                  {storeMenuContent}
                </DropDrawer>
              )}
              icon={(
                <Avatar
                  className="max-md:size-16! shadow-[2px_2px_5px_rgba(0,0,0,0.5)]"
                  size="lg"
                  src={store.logoUrl ?? undefined}
                  alt={store.name}
                  shape="square"
                >
                  <Store className="size-8 md:size-4 text-primary" />
                </Avatar>
              )}
            />
            {store.coverImage ? (
              <div className="pointer-events-none absolute inset-x-0 top-0 h-full mask-b-from-60% mask-r-from-60% mask-l-from-60% mask-t-from-60% overflow-hidden">
                <Image
                  src={store.coverImage}
                  alt=""
                  fill
                  className="object-cover opacity-50"
                />
                <div className="absolute inset-0 bg-linear-to-b from-transparent to-background/70" />
              </div>
            ) : null}
            <Link href={`/stores/${store.subdomain}`} className="absolute inset-0 z-0" aria-label={store.name} />
            <BaseCardFooter>
              <div className="flex items-center gap-1 text-muted-foreground">
                <Calendar className="size-3 text-primary" />
                <Text size="xs">{formatDate(store.createdAt)}</Text>
              </div>
              <DropDrawer>
                <DropDrawerTrigger asChild>
                  <Button size="icon" variant="default" className='md:hidden relative z-10'>
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropDrawerTrigger>
                {storeMenuContent}
              </DropDrawer>
            </BaseCardFooter>
          </BaseCard>
        </BaseSurface>
      )}
    </motion.article >
  );
}
