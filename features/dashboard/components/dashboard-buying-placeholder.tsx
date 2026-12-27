'use client';

/**
 * Dashboard Buying Placeholder
 *
 * Shown instead of the store stats when the dashboard is in "Buying"
 * mode, which isn't implemented yet.
 */

import { ShoppingBag } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { DashboardModeToggle } from '@/features/dashboard/components/dashboard-mode-toggle';
import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Item } from '@/features/global/components/item/item';

export function DashboardBuyingPlaceholder() {
  const t = useTranslations('dashboard.buying');

  return (
    <section className="flex flex-col flex-1 min-h-0">
      {/* On mobile the sheet's tag/rev bar is hidden, so the mode toggle lives here (as it does in the stores section header) */}
      <div className="mb-2 flex justify-end md:hidden">
        <DashboardModeToggle />
      </div>
      <BaseSurface
        className="group flex flex-1 min-h-0 items-center justify-center"
        grainy
      >
        <Item
          rounded="md"
          layout="vertical"
          variant="ghost"
          icon={<ShoppingBag />}
          iconSize="2xl"
          iconVariant="primary"
          size="2xl"
          label={t('title')}
          description={t('description')}
          className="opacity-50 group-hover:opacity-100"
        />
      </BaseSurface>
    </section>
  );
}
