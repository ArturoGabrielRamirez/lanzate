'use client';

import { motion } from 'framer-motion';
import { Store } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { IndustrialCard } from '@/features/global/components/industrial-card';
import { Item } from '@/features/global/components/item/item';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import { ONBOARDING_IDS } from '@/features/onboarding/constants/onboarding-ids';
import { CreateStoreButtonGate } from '@/features/stores/components/create-store-button-gate';
import type { FirstStoreCTAProps } from '@/features/stores/types/components';

const DEFAULT_ANIMATION_DELAY = 0.1;

/**
 * FirstStoreCTA Component
 *
 * A call-to-action card displayed when a user has no stores.
 * Encourages first-time users to create their first store.
 *
 * Features:
 * - Same IndustrialCard/Item styling as StoreCard/NewStoreCard, so it sits in
 *   the grid like any other store card (next to the Navi card) instead of a
 *   standalone full-width block
 * - Heading + description from translations
 * - CreateStoreButtonGate for store creation with limit enforcement
 * - Spans both columns on mobile (nothing sits beside it until a store exists),
 *   back to a single column from lg, where the Navi card shares the row
 * - Framer-motion entrance animation
 *
 * @example
 * ```tsx
 * <FirstStoreCTA
 *   currentStoreCount={0}
 *   accountType="FREE"
 * />
 * ```
 */
export function FirstStoreCTA({
  currentStoreCount,
  accountType,
  index = 0,
  animationDelay = DEFAULT_ANIMATION_DELAY,
}: FirstStoreCTAProps) {
  const t = useTranslations('store.firstStore');
  const isMobile = useIsMobile();

  return (
    <motion.div
      className="col-span-2 lg:col-span-1"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3, delay: index * animationDelay }}
    >
      <IndustrialCard tone="raised" tag={t('heading').toUpperCase()} hover grainy className="group h-full min-h-30">
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-4">
          <Item
            rounded="none"
            iconRounded="none"
            layout="vertical"
            variant="ghost"
            icon={<Store />}
            iconSize={isMobile ? 'lg' : '2xl'}
            iconVariant="primary"
            size={isMobile ? 'sm' : 'lg'}
            label={t('heading')}
            description={t('description')}
            className="opacity-50 group-hover:opacity-100 text-center bg-transparent"
          />
          <div className="opacity-50 group-hover:opacity-100">
            <CreateStoreButtonGate
              currentStoreCount={currentStoreCount}
              accountType={accountType}
              id={ONBOARDING_IDS.firstStoreButton}
            />
          </div>
        </div>
      </IndustrialCard>
    </motion.div>
  );
}
