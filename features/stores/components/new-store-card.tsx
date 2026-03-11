'use client';

/**
 * New Store Card Component
 *
 * Dashed-border card for creating a new store.
 * Includes animation support and store limit gating.
 *
 * @example
 * ```tsx
 * <NewStoreCard currentStoreCount={2} accountType="FREE" index={3} />
 * ```
 */

import { motion } from 'framer-motion';
import { Store } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Avatar } from '@/features/global/components/avatar/avatar';
import {
  BaseCard,
  BaseCardContent,
} from '@/features/global/components/base-card';
import { Text } from '@/features/global/components/typography/text/text';
import { Title } from '@/features/global/components/typography/title/title';
import { CreateStoreButtonGate } from '@/features/stores/components/create-store-button-gate';
import type { NewStoreCardProps } from '@/features/stores/types';

const DEFAULT_ANIMATION_DELAY = 0.1;

export function NewStoreCard({
  currentStoreCount,
  accountType,
  index = 0,
  animationDelay = DEFAULT_ANIMATION_DELAY,
}: NewStoreCardProps) {
  const t = useTranslations('store.newStoreCard')
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3, delay: index * animationDelay }}
    >
      <BaseCard variant="muted" hover="default" size="sm" className="h-full min-h-30 items-center justify-center group">
        <BaseCardContent className="flex flex-col items-center gap-2 opacity-50 group-hover:opacity-100">
          <Avatar size="md">
            <Store />
          </Avatar>
          <div>
            <Title size="sm" className="text-center hidden md:block">{t('title')}</Title>
            <Text size="xs" className="text-center">{t('subtitle')}</Text>
          </div>
          <CreateStoreButtonGate
            currentStoreCount={currentStoreCount}
            accountType={accountType}
          />
        </BaseCardContent>
      </BaseCard>
    </motion.div>
  );
}
