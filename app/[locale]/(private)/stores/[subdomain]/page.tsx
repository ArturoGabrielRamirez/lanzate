import { redirect } from 'next/navigation';

import { getStoreDetailAction } from '@/features/stores/actions/get-store-detail.action';
import type { StorefrontPageProps } from '@/features/stores/types';

/**
 * Store Root Page
 *
 * Thin redirect gate: owners land on the "Mi Tienda" overview (Inicio),
 * employees land on Orders — same split that existed before this page's
 * content moved into /operations.
 */
export default async function StoreRootPage({ params }: StorefrontPageProps) {
  const { subdomain, locale } = await params;

  // Auth is handled by the parent layout

  const result = await getStoreDetailAction(subdomain);

  // Layout already guards against no-access users (calls notFound).
  // If we reach here with an error it means the user is an employee (not owner).
  if (result.hasError || !result.payload) {
    redirect(`/${locale}/stores/${subdomain}/orders`);
  }

  redirect(`/${locale}/stores/${subdomain}/operations`);
}
