'use client';

import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/features/global/components/button/button';
import type { StoreSettingsSection } from '@/features/stores/constants/routes';
import { getStoreSettingsPath } from '@/features/stores/constants/routes';
import { STORE_SETTINGS_NEXT } from '@/features/stores/constants/settings-navigation.constants';
import type { SettingsNextLinkProps } from '@/features/stores/types/settings-navigation.types';
import { Link, usePathname } from '@/i18n/navigation';

/**
 * "Siguiente: …" at the bottom of a settings screen: goes to the next screen of the same sidebar
 * group. It reads the current screen from the URL, so one copy in the settings layout covers all of
 * them; the last screen of a group shows nothing.
 */
export function SettingsNextLink({ subdomain }: SettingsNextLinkProps) {
  const t = useTranslations('store.settings.next');
  const tSidebar = useTranslations('store.sidebar');
  const pathname = usePathname();

  const current = pathname.split('/settings/')[1]?.split('/')[0] as StoreSettingsSection | undefined;
  const next = current ? STORE_SETTINGS_NEXT[current] : undefined;
  if (!next) return null;

  return (
    <div className="flex justify-end">
      <Button asChild variant="outline" size="sm">
        <Link href={getStoreSettingsPath(subdomain, next)}>
          {t('label', { section: tSidebar(next) })}
          <ArrowRight />
        </Link>
      </Button>
    </div>
  );
}
