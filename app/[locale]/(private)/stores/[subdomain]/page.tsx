import { redirect } from 'next/navigation';

import { requireAuth } from '@/features/auth/utils';
import { getStoreAccessContextData } from '@/features/stores/data';
import type { StorefrontPageProps } from '@/features/stores/types';

/**
 * Store Root Page
 *
 * Redirect gate for both owners and employees.
 * Owners land on the "Mi Tienda" dashboard (/operations).
 * Employees are sent to the first section they can access, ordered by
 * general usefulness: products → expiry → branches → promotions → orders → settings.
 * Putting /orders last prevents the notification bell from looking auto-triggered.
 */
export default async function StoreRootPage({ params }: StorefrontPageProps) {
  const { subdomain, locale } = await params;

  const { dbUser } = await requireAuth();

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

  if (!accessContext) {
    redirect(`/${locale}/stores`);
  }

  if (accessContext.isOwner) {
    redirect(`/${locale}/stores/${subdomain}/operations`);
  }

  // Employee: redirect to first accessible section
  const p = accessContext.permissions;

  if (p.can_create_products || p.can_update_products) {
    redirect(`/${locale}/stores/${subdomain}/products`);
  }
  if (p.can_manage_stock) {
    redirect(`/${locale}/stores/${subdomain}/operations/expiry`);
  }
  if (p.can_manage_branches) {
    redirect(`/${locale}/stores/${subdomain}/operations/branches`);
  }
  if (p.can_manage_promotions) {
    redirect(`/${locale}/stores/${subdomain}/promotions`);
  }
  if (p.can_create_orders || p.can_update_orders) {
    redirect(`/${locale}/stores/${subdomain}/orders`);
  }
  if (p.can_manage_store) {
    redirect(`/${locale}/stores/${subdomain}/settings/general`);
  }

  // No permissions at all: send back to stores list
  redirect(`/${locale}/stores`);
}
