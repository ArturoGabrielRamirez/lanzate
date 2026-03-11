/**
 * Admin Panel Section Component
 *
 * Displays a grid of admin cards for store management.
 */

"use client";

import { BarChart3, Box, MapPin, Users } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { AdminCard } from '@/features/stores/components/admin-card';
import type { AdminPanelSectionProps } from '@/features/stores/types';

export function AdminPanelSection({
  subdomain,
  productCount,
  branchCount,
}: AdminPanelSectionProps) {
  const t = useTranslations('store.adminPanel');

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-foreground">
          {t('title')}
        </h2>
        <Link
          href={`/stores/${subdomain}/admin`}
          className="text-sm text-primary hover:underline"
        >
          {t('viewAll')}
        </Link>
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
          subtitle={t('comingSoon')}
          disabled
        />
        <AdminCard
          icon={MapPin}
          iconClassName="bg-emerald-500"
          title={t('branches')}
          subtitle={t('branchCount', { count: branchCount })}
          href={`/stores/${subdomain}/branches`}
        />
        <AdminCard
          icon={BarChart3}
          iconClassName="bg-orange-500"
          title={t('analytics')}
          subtitle={t('comingSoon')}
          disabled
        />
      </div>
    </section>
  );
}
