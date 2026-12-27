'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { Banknote, Rocket, ShoppingBag, Store } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { DashboardWelcomeDialog } from '@/features/dashboard/components/dashboard-welcome-dialog';
import { IndustrialCard } from '@/features/global/components/industrial-card';
import { Item } from '@/features/global/components/item/item';
import { Text } from '@/features/global/components/typography/text/text';
import { Title } from '@/features/global/components/typography/title/title';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import { ONBOARDING_IDS } from '@/features/onboarding/constants/onboarding-ids';
import { CreateStoreButtonGate } from '@/features/stores/components/create-store-button-gate';

import type { AccountType } from '@prisma/client';

interface DashboardFirstStepHeroProps {
  accountType: AccountType;
}

const STEP_STAGGER_SECONDS = 0.1;

/**
 * What an account with no store sees on the dashboard (G1): a welcome header, the three steps to
 * start selling as small cards and the "create store" button at full opacity. It takes all the
 * height the dashboard leaves (the skeleton of the "first store" variant has the same shape).
 * Also mounts the welcome dialog.
 */
export function DashboardFirstStepHero({ accountType }: DashboardFirstStepHeroProps) {
  const t = useTranslations('onboarding.guides.hero');
  const reduceMotion = useReducedMotion();
  const isMobile = useIsMobile();

  const steps = [
    { icon: <Store />, label: t('step1'), hint: t('step1Hint') },
    { icon: <ShoppingBag />, label: t('step2'), hint: t('step2Hint') },
    { icon: <Banknote />, label: t('step3'), hint: t('step3Hint') },
  ];

  return (
    <motion.div
      className="flex min-h-0 flex-1 flex-col"
      initial={reduceMotion ? false : { opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3 }}
    >
      <IndustrialCard tone="raised" tag={t('eyebrow').toUpperCase()} grainy className="min-h-60 flex-1">
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6 overflow-y-auto p-4 md:gap-8 md:p-8">
          <motion.div
            animate={reduceMotion ? undefined : { y: [0, -4, 0] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
          >
            <Item
              variant="ghost"
              padding="none"
              icon={<Rocket className="size-8" />}
              iconVariant="primary"
              iconSize="2xl"
              iconRounded="full"
            />
          </motion.div>
          <div className="flex flex-col items-center gap-2">
            <Title size="md" align="center" flush>
              {t('title')}
            </Title>
            <Text size="xs" align="center" flush>
              {t('subtitle')}
            </Text>
          </div>
          <ol className="grid w-full max-w-4xl grid-cols-1 gap-3 md:grid-cols-3 md:gap-4">
            {steps.map((step, index) => (
              <motion.li
                key={step.label}
                initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.15 + index * STEP_STAGGER_SECONDS }}
              >
                <IndustrialCard tag={t('stepTag', { number: index + 1 })} className="h-full">
                  <Item
                    variant="ghost"
                    rounded="none"
                    padding="lg"
                    layout={isMobile ? 'horizontal' : 'vertical'}
                    size="lg"
                    icon={step.icon}
                    iconVariant="primary"
                    iconSize="xl"
                    iconRounded="none"
                    label={step.label}
                    description={step.hint}
                    descriptionClassName="whitespace-normal overflow-visible"
                    className="h-full"
                  />
                </IndustrialCard>
              </motion.li>
            ))}
          </ol>
          <div className="flex flex-col items-center gap-2">
            <CreateStoreButtonGate currentStoreCount={0} accountType={accountType} id={ONBOARDING_IDS.firstStoreButton} />
            <Text size="caption" align="center" flush>
              {t('ctaHint')}
            </Text>
          </div>
        </div>
      </IndustrialCard>
      <DashboardWelcomeDialog />
    </motion.div>
  );
}
