'use client';

import { motion } from 'framer-motion';
import { useTranslations } from 'next-intl';

import { DashboardModeToggle } from '@/features/dashboard/components/dashboard-mode-toggle';
import { DASHBOARD_HEADER_ANIMATION_DELAY } from '@/features/dashboard/constants/dashboard.constants';
import type { DashboardHeaderProps } from '@/features/dashboard/types/store-stats';
import { Text } from "@/features/global/components/typography/text/text";
import { Title } from "@/features/global/components/typography/title/title";

/**
 * Dashboard Header Component
 *
 * Displays a personalized greeting and global search bar.
 * Matches the design from general-dashboard-after-login.png.
 *
 * Features:
 * - Personalized greeting: "Hola, [User Name]!"
 * - Falls back to email if name is not available
 * - Global search bar placeholder
 * - Animated card entrance with framer-motion
 * - Responsive design
 */
export function DashboardHeader({ userName, userEmail, isNewUser }: DashboardHeaderProps) {
  const t = useTranslations('dashboard.header');
  const displayName = userName || userEmail;

  return (
    <motion.header
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex items-center justify-between gap-4"
    >
      <div className="grow">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative"
        >
          <DashboardModeToggle />
          <Title size="lg" className='border-b-primary/30 grow'>
            {t('greeting', { name: displayName })}
          </Title>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: DASHBOARD_HEADER_ANIMATION_DELAY }}
        >
          <Text size="xs">
            {t(isNewUser ? 'welcome' : 'welcomeBack')}
          </Text>
        </motion.div>
      </div>

    </motion.header>
  );
}
