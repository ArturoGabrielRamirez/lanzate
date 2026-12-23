"use client";

/**
 * QuotaExhaustedView
 *
 * Shown when the user has used all their monthly messages.
 * Displays Lanzatito in the 'error' state with a friendly explanation
 * and a link to the billing page to upgrade their plan.
 */

import { useTranslations } from 'next-intl';

import { NaviMascot } from '@/features/ai-assistant/components/lanzatito-mascot/navi-mascot';
import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';
import { Link } from '@/i18n/navigation';

export function QuotaExhaustedView() {
  const t = useTranslations('aiAssistant');

  return (
    <div className="flex flex-col items-center justify-center flex-1 gap-4 p-6 text-center">
      <NaviMascot state="error" size={80} />

      <div className="space-y-2">
        <Text size="xs" tone="foreground" weight="semibold">
          {t('quotaExhausted')}
        </Text>
        <Text size="caption">
          {t('quotaExhaustedDescription')}
        </Text>
      </div>

      <Button asChild variant="default" size="sm">
        <Link href="/profile/billing">
          {t('upgradeButton')}
        </Link>
      </Button>
    </div>
  );
}
