/**
 * Admin Panel Section Component
 *
 * Displays a grid of admin cards for store management.
 */

"use client";

import { BarChart3, Box, CalendarClock, MapPin, Tag, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { AdminCard } from '@/features/stores/components/admin-card';
import type { AdminPanelSectionProps } from '@/features/stores/types';

export function AdminPanelSection({
  subdomain,
  productCount,
  branchCount,
  runningEventsCount,
  expiryAlertCount,
}: AdminPanelSectionProps) {
  const t = useTranslations('store.adminPanel');

  const promotionsSubtitle = runningEventsCount > 0
    ? t('promotions.runningCount', { count: runningEventsCount })
    : t('promotions.empty');

  const expirySubtitle = expiryAlertCount > 0
    ? t('expiry.alertCount', { count: expiryAlertCount })
    : t('expiry.allClear');

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-foreground">
          {t('title')}
        </h2>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-1 xl:grid-cols-2">
        <AdminCard
          icon={Box}
          iconClassName="bg-violet-500"
          title={t('products')}
          subtitle={t('productCount', { count: productCount })}
          href={`/stores/${subdomain}/products`}
        />
        <AdminCard
          icon={Users}
          iconClassName="bg-pink-500"
          title={t('employees')}
          subtitle={t('employeesSubtitle')}
          href={`/stores/${subdomain}/operations/employees`}
        />
        <AdminCard
          icon={MapPin}
          iconClassName="bg-emerald-500"
          title={t('branches')}
          subtitle={t('branchCount', { count: branchCount })}
          href={`/stores/${subdomain}/operations/branches`}
        />
        <AdminCard
          icon={Tag}
          iconClassName="bg-orange-500"
          title={t('promotions.title')}
          subtitle={promotionsSubtitle}
          href={`/stores/${subdomain}/promotions`}
        />
        <AdminCard
          icon={BarChart3}
          iconClassName="bg-indigo-500"
          title={t('analytics')}
          subtitle={t('analyticsSubtitle')}
          href={`/stores/${subdomain}/analytics`}
        />
        <AdminCard
          icon={CalendarClock}
          iconClassName={expiryAlertCount > 0 ? 'bg-amber-500' : 'bg-slate-500'}
          title={t('expiry.title')}
          subtitle={expirySubtitle}
          href={`/stores/${subdomain}/operations/expiry`}
        />
      </div>
    </section>
  );
}
