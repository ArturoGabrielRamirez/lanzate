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

import { IndustrialCard } from '@/features/global/components/industrial-card';
import { Item } from '@/features/global/components/item/item';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import { CreateStoreButtonGate } from '@/features/stores/components/create-store-button-gate';
import type { NewStoreCardProps } from '@/features/stores/types';

const DEFAULT_ANIMATION_DELAY = 0.1;

export function NewStoreCard({
  currentStoreCount,
  accountType,
  index = 0,
  animationDelay = DEFAULT_ANIMATION_DELAY,
}: NewStoreCardProps) {

  const isMobile = useIsMobile()
  const t = useTranslations('store.newStoreCard')

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3, delay: index * animationDelay }}
    >
      <IndustrialCard tone="raised" tag={t('title').toUpperCase()} hover grainy className="group h-full min-h-30">
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-4">
          <Item
            rounded="none"
            iconRounded="none"
            layout="vertical"
            variant="ghost"
            icon={<Store />}
            iconSize={isMobile ? "lg" : "2xl"}
            iconVariant="primary"
            size={isMobile ? "sm" : "lg"}
            label={t('title')}
            description={t('subtitle')}
            className="opacity-50 group-hover:opacity-100 bg-transparent"
          />
          <div className="opacity-50 group-hover:opacity-100">
            <CreateStoreButtonGate
              currentStoreCount={currentStoreCount}
              accountType={accountType}
            />
          </div>
        </div>
      </IndustrialCard>
    </motion.div>
  );
}
