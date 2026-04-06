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
import { Calendar, MoreVertical, Store } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useLocale } from 'next-intl';

import { Avatar } from '@/features/global/components/avatar/avatar';
import {
  BaseCard,
  BaseCardContent,
  BaseCardFooter,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';
import { Title } from '@/features/global/components/typography/title/title';
import type { StoreCardProps } from '@/features/stores/types';
import { formatDate, truncateText } from '@/features/stores/utils';

const DEFAULT_ANIMATION_DELAY = 0.1;

export function StoreCard({
  store,
  index = 0,
  animationDelay = DEFAULT_ANIMATION_DELAY,
}: StoreCardProps) {
  const locale = useLocale();
  return (
    <motion.article
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3, delay: index * animationDelay }}
      className="flex"
    >
      <BaseCard size="sm" hover="default" className="grow relative justify-center md:justify-start overflow-hidden p-0">
        <Link href={`/${locale}/stores/${store.subdomain}`} className="absolute inset-0 z-10" aria-label={store.name} />

        {/* Cover image banner — absolute + pointer-events-none so it doesn't interfere with the Link overlay */}
        {store.coverImage ? (
          <div className="pointer-events-none absolute inset-x-0 top-0 h-20 overflow-hidden">
            <Image
              src={store.coverImage}
              alt=""
              fill
              className="object-cover opacity-50"
            />
            <div className="absolute inset-0 bg-linear-to-b from-transparent to-background/70" />
          </div>
        ) : null}

        <div className="absolute top-2 right-2 z-20">
          <Button size="icon" variant="outline">
            <MoreVertical className="h-4 w-4" />
          </Button>
        </div>

        <BaseCardContent className={`flex flex-col items-center gap-2 md:items-start ${store.coverImage ? 'pt-14' : ''}`}>
          <Avatar
            className="max-md:size-16! ring-2 ring-background"
            size="sm"
            src={store.logoUrl ?? undefined}
            alt={store.name}
            shape="square"
          >
            <Store className="size-8 md:size-4 text-primary" />
          </Avatar>
          <div className="text-center md:text-left">
            <Title size="sm">{truncateText(store.name, 20)}</Title>
            <Text size="xs">{truncateText(store.description, 40)}</Text>
          </div>
        </BaseCardContent>
        <BaseCardFooter align="start" className="hidden md:flex">
          <div className="flex items-center gap-1 text-muted-foreground">
            <Calendar className="h-3 w-3" />
            <Text size="xs">{formatDate(store.createdAt)}</Text>
          </div>
        </BaseCardFooter>
      </BaseCard>
    </motion.article>
  );
}
