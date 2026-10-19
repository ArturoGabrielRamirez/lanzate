import {
  BarChart3,
  Box,
  CalendarClock,
  MapPin,
  Settings2,
  ShoppingBag,
  ShoppingCart,
  Tag,
} from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { AdminCard } from '@/features/stores/components/admin-card';
import type { EmployeeStoreHomeProps } from '@/features/stores/types/components';

export async function EmployeeStoreHome({ subdomain, permissions }: EmployeeStoreHomeProps) {
  const t = await getTranslations('store.adminPanel');

  const canCreateOrders = permissions.can_create_orders || permissions.can_update_orders;
  const canSeeProducts = permissions.can_create_products || permissions.can_update_products;
  const canManageStock = permissions.can_manage_stock;
  const canManageBranches = permissions.can_manage_branches;
  const canManagePromotions = permissions.can_manage_promotions;
  const canManageStore = permissions.can_manage_store;
  const canViewReports = permissions.can_view_reports;

  return (
    <section className="space-y-3 w-full">
      <div className="grid grid-cols-2 gap-3 w-full">
        {canCreateOrders && (
          <AdminCard
            icon={ShoppingCart}
            iconVariant="primary"
            title={t('newSale')}
            subtitle={t('newSaleSubtitle')}
            href="/new-sale"
            className="col-span-2"
          />
        )}
        {canSeeProducts && (
          <AdminCard
            icon={Box}
            iconVariant="violet"
            title={t('products')}
            subtitle={t('productsSubtitle')}
            href={`/stores/${subdomain}/products`}
          />
        )}
        {canCreateOrders && (
          <AdminCard
            icon={ShoppingBag}
            iconVariant="info"
            title={t('orders')}
            subtitle={t('ordersSubtitle')}
            href={`/stores/${subdomain}/orders`}
          />
        )}
        {canManageStock && (
          <AdminCard
            icon={CalendarClock}
            iconVariant="amber"
            title={t('expiry.title')}
            subtitle={t('expiry.subtitle')}
            href={`/stores/${subdomain}/products/expiry`}
          />
        )}
        {canManageBranches && (
          <AdminCard
            icon={MapPin}
            iconVariant="emerald"
            title={t('branches')}
            subtitle={t('branchesSubtitle')}
            href={`/stores/${subdomain}/operations/branches`}
          />
        )}
        {canManagePromotions && (
          <AdminCard
            icon={Tag}
            iconVariant="orange"
            title={t('promotions.title')}
            subtitle={t('promotions.subtitle')}
            href={`/stores/${subdomain}/products/promotions`}
          />
        )}
        {canManageStore && (
          <AdminCard
            icon={Settings2}
            iconVariant="slate"
            title={t('settings')}
            subtitle={t('settingsSubtitle')}
            href={`/stores/${subdomain}/settings/general`}
          />
        )}
        {canViewReports && (
          <AdminCard
            icon={BarChart3}
            iconVariant="indigo"
            title={t('analytics')}
            subtitle={t('analyticsSubtitle')}
            href={`/stores/${subdomain}/analytics`}
          />
        )}
      </div>
    </section>
  );
}
