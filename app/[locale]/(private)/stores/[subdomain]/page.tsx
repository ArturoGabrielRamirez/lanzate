import { redirect } from 'next/navigation';

import { requireAuth } from '@/features/auth/utils';
import { ContainerInner } from '@/features/global/components/container';
import { EmployeeStoreHome } from '@/features/stores/components/employee-store-home';
import { getStoreAccessContextData } from '@/features/stores/data';
import type { StorefrontPageProps } from '@/features/stores/types';

/**
 * Store Root Page
 *
 * Owners are redirected to /operations (their full admin dashboard).
 * Employees see a contextual home that shows only the sections they can access,
 * with "Nueva Venta" prominently featured when they have order creation rights.
 */
export default async function StoreRootPage({ params }: StorefrontPageProps) {
  const { subdomain, locale } = await params;

  const { dbUser } = await requireAuth();

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

  if (!accessContext || accessContext.store.deletedAt) {
    redirect(`/${locale}/stores`);
  }

  if (accessContext.isOwner) {
    redirect(`/${locale}/stores/${subdomain}/operations`);
  }

  return (
    <ContainerInner className="grow flex flex-col gap-4 pt-2">
      <EmployeeStoreHome
        subdomain={subdomain}
        permissions={accessContext.permissions}
      />
    </ContainerInner>
  );
}
