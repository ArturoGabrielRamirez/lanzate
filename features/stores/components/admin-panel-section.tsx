/**
 * Admin Panel Section Component
 *
 * Displays a grid of admin cards for store management.
 */

"use client";

import { BarChart3, Box, CalendarClock, MapPin, ShoppingCart, Tag, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { MpLogo } from '@/features/marketplace/components/mp-logo';
import { AdminCard } from '@/features/stores/components/admin-card';
import type { AdminPanelSectionProps } from '@/features/stores/types';

function MpLogoIcon({ className }: { className?: string }) {
  return <MpLogo className={className} size={20} />
}

export function AdminPanelSection({
  subdomain,
  productCount,
  branchCount,
  runningEventsCount,
  expiryAlertCount,
  mpHref,
}: AdminPanelSectionProps) {
  const t = useTranslations('store.adminPanel');

  const promotionsSubtitle = runningEventsCount > 0
    ? t('promotions.runningCount', { count: runningEventsCount })
    : t('promotions.empty');

  const expirySubtitle = expiryAlertCount > 0
    ? t('expiry.alertCount', { count: expiryAlertCount })
    : t('expiry.allClear');

  return (
    <section className="space-y-4 w-full">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-1 xl:grid-cols-2 w-full">
        <AdminCard
          icon={ShoppingCart}
          iconVariant="primary"
          title={t('newSale')}
          subtitle={t('newSaleSubtitle')}
          href="/new-sale"
          className="col-span-2 lg:col-span-1 xl:col-span-2"
        />
        <AdminCard
          icon={Box}
          iconVariant="violet"
          title={t('products')}
          subtitle={t('productCount', { count: productCount })}
          href={`/stores/${subdomain}/products`}
        />
        <AdminCard
          icon={Users}
          iconVariant="pink"
          title={t('employees')}
          subtitle={t('employeesSubtitle')}
          href={`/stores/${subdomain}/operations/employees`}
        />
        <AdminCard
          icon={MapPin}
          iconVariant="emerald"
          title={t('branches')}
          subtitle={t('branchCount', { count: branchCount })}
          href={`/stores/${subdomain}/operations/branches`}
        />
        <AdminCard
          icon={Tag}
          iconVariant="orange"
          title={t('promotions.title')}
          subtitle={promotionsSubtitle}
          href={`/stores/${subdomain}/promotions`}
        />
        <AdminCard
          icon={BarChart3}
          iconVariant="indigo"
          title={t('analytics')}
          subtitle={t('analyticsSubtitle')}
          href={`/stores/${subdomain}/analytics`}
        />
        <AdminCard
          icon={CalendarClock}
          iconVariant={expiryAlertCount > 0 ? 'amber' : 'slate'}
          title={t('expiry.title')}
          subtitle={expirySubtitle}
          href={`/stores/${subdomain}/operations/expiry`}
        />
        {mpHref && (
          <AdminCard
            icon={MpLogoIcon}
            iconVariant="ghost"
            title={t('mercadopago.title')}
            subtitle={t('mercadopago.subtitle')}
            href={mpHref}
            className="col-span-2 lg:col-span-1 xl:col-span-2"
          />
        )}
      </div>
    </section>
  );
}
